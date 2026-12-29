import { createHmac } from 'node:crypto';
import type { BrowserContext } from '@playwright/test';
import postgres from 'postgres';

/**
 * Реальная серверная admin-сессия для e2e админки (без моков better-auth).
 * Токен читается только для чтения из локальной/тестовой БД; тесты используют
 * его лишь для GET-навигации и не выполняют мутаций.
 *
 * Без DATABASE_URL, BETTER_AUTH_SECRET или активной admin-сессии вернётся
 * причина — тесты должны корректно пропуститься, а не падать.
 */
try {
	process.loadEnvFile?.();
} catch {
	// .env может отсутствовать: CI/compose передают переменные окружения напрямую.
}

function unquote(value: string | undefined): string | undefined {
	if (!value) return value;
	if (
		(value.startsWith('"') && value.endsWith('"')) ||
		(value.startsWith("'") && value.endsWith("'"))
	) {
		return value.slice(1, -1);
	}
	return value;
}

const SESSION_TOKEN_COOKIE = (() => {
	const raw = unquote(process.env.BETTER_AUTH_COOKIE_PREFIX)?.trim();
	const normalized = raw ? raw.replace(/[^a-zA-Z0-9_-]/g, '') || 'better-auth' : 'better-auth';
	// vite preview запускает production-сборку, поэтому better-auth ставит __Secure--префикс.
	return `__Secure-${normalized}.session_token`;
})();

export type AdminSession = {
	token: string;
	secret: string;
	cookieName: string;
	sessionId: string;
	userId: string;
};

export type AdminSessionLookup =
	{ session: AdminSession; reason: null } | { session: null; reason: string };

/** Только loopback и `test-db` из compose.test.yml; чужие (prod/staging) БД не читаем. */
function isLocalSessionSource(url: string): boolean {
	let parsed: URL;
	try {
		parsed = new URL(url);
	} catch {
		return false;
	}
	if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') return false;
	const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
	const dbName = decodeURIComponent(parsed.pathname.replace(/^\//, '')).toLowerCase();
	const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '::1';
	const isDockerTestStack = host === 'test-db' && dbName.endsWith('_test');
	return isLoopback || isDockerTestStack;
}

export async function findAdminSession(): Promise<AdminSessionLookup> {
	if (process.env.NODE_ENV === 'production') {
		return { session: null, reason: 'NODE_ENV=production — admin-сессия не берётся из БД' };
	}
	const databaseUrl = unquote(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL);
	const secret = unquote(process.env.BETTER_AUTH_SECRET);
	if (!databaseUrl) {
		return { session: null, reason: 'DATABASE_URL не задан — admin-сессия недоступна' };
	}
	if (!secret) {
		return { session: null, reason: 'BETTER_AUTH_SECRET не задан — cookie не подписать' };
	}
	if (!isLocalSessionSource(databaseUrl)) {
		return {
			session: null,
			reason: 'DATABASE_URL не localhost/test-db — не используем чужие admin-сессии'
		};
	}
	const sql = postgres(databaseUrl, { max: 1, connect_timeout: 5, idle_timeout: 5 });
	try {
		const rows = await sql<{ token: string; sessionId: string; userId: string }[]>`
			select s.token, s.id as "sessionId", s.user_id as "userId"
			from session s
			join "user" u on u.id = s.user_id
			where s.expires_at > now() and u.role = 'admin'
			order by s.created_at desc
			limit 1
		`;
		const token = rows[0]?.token;
		if (!token) {
			return {
				session: null,
				reason: 'в БД нет активной admin-сессии — войдите админом и повторите'
			};
		}
		return {
			session: {
				token,
				secret,
				cookieName: SESSION_TOKEN_COOKIE,
				sessionId: rows[0].sessionId,
				userId: rows[0].userId
			},
			reason: null
		};
	} catch (error) {
		return {
			session: null,
			reason: `БД недоступна: ${error instanceof Error ? error.message : String(error)}`
		};
	} finally {
		await sql.end({ timeout: 2 }).catch(() => {});
	}
}

/** Подписанная better-auth cookie на localhost (как в .uiux-review/lib/auth.mjs). */
export async function addAdminSessionCookie(
	context: BrowserContext,
	session: AdminSession
): Promise<void> {
	const signature = createHmac('sha256', session.secret).update(session.token).digest('base64');
	const value = encodeURIComponent(`${session.token}.${signature}`);
	await context.addCookies([
		{
			name: session.cookieName,
			value,
			domain: 'localhost',
			path: '/',
			httpOnly: true,
			secure: true,
			sameSite: 'Lax'
		}
	]);
}
