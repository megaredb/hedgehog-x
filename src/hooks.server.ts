import { json, redirect, type Handle, type RequestEvent } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { session as sessionTable } from '$lib/server/db/auth.schema';
import { getSubscriptionRecord } from '$lib/server/subscriptions/entitlement';
import { building } from '$app/environment';
import { auth } from '$lib/server/auth';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { ensureDefaultBooks } from '$lib/server/db/seed';
import { recordHttpRequest, recordSyncRequest, recordServerError } from '$lib/server/metrics';
import { createLogger } from '$lib/logger';
import { startCryptoDonationScanner } from '$lib/server/crypto-donations';
import { isTrustedRequest } from '$lib/server/request-origin';

const log = createLogger('App');

export const handleError = ({ error, event }: { error: unknown; event: RequestEvent }) => {
	recordServerError();
	log.error(`Unhandled error on ${event.url.pathname}`, error);
	return { message: 'Внутренняя ошибка сервера' };
};

if (!building) {
	ensureDefaultBooks().catch((err) => {
		console.error('[hooks.server] Failed to run initial database seed:', err);
	});
}

const MAX_UPLOAD_REQUEST_BYTES = 520 * 1024 * 1024; // 500 MB audio + form overhead
const MAX_PROFILE_REQUEST_BYTES = 16 * 1024 * 1024;
const MAX_STATE_CHANGE_BYTES = 1024 * 1024;
const UPLOAD_RATE_WINDOW_MS = 60_000;
const UPLOAD_RATE_MAX = 30;
const uploadRate = new Map<string, { count: number; resetAt: number }>();

function allowUpload(event: RequestEvent): boolean {
	const now = Date.now();
	let key = 'unknown';
	try {
		key = event.getClientAddress();
	} catch {
		// Keep the shared fallback bucket for non-HTTP test contexts.
	}
	const current = uploadRate.get(key);
	if (!current || current.resetAt <= now) {
		uploadRate.set(key, { count: 1, resetAt: now + UPLOAD_RATE_WINDOW_MS });
		if (uploadRate.size > 1000) {
			for (const [ip, bucket] of uploadRate) {
				if (bucket.resetAt <= now) uploadRate.delete(ip);
			}
		}
		return true;
	}
	current.count += 1;
	return current.count <= UPLOAD_RATE_MAX;
}

const PROTECTED_PAGES = new Set(['/history', '/downloads']);

const handleBetterAuth: Handle = async ({ event, resolve }) => {
	const pathname = event.url.pathname;
	const stateChanging = !['GET', 'HEAD', 'OPTIONS'].includes(event.request.method);

	// CSRF: browsers attach Origin to state-changing requests. Reject foreign
	// origins before any body is read. Server-to-server endpoints (better-auth
	// callbacks, Telegram webhook) authenticate themselves and are exempt.
	if (
		!building &&
		stateChanging &&
		pathname.startsWith('/api/') &&
		!pathname.startsWith('/api/auth/') &&
		pathname !== '/api/telegram/webhook'
	) {
		if (!isTrustedRequest(event.request, event.url)) {
			// A request without credentials cannot cause a CSRF effect; let it
			// reach the route so it gets the normal 401 instead of a blanket 403.
			const cookie = event.request.headers.get('cookie') ?? '';
			const hasSessionCookie = /(?:^|;\s*)(?:__Secure-)?better-auth\.session_token=/.test(cookie);
			if (hasSessionCookie) {
				return json({ error: 'Недопустимый источник запроса' }, { status: 403 });
			}
		}
	}

	// Parse limits: admin uploads are capped separately, profile avatars are
	// allowed a larger body, everything else (JSON APIs) stays small so an
	// anonymous request cannot force a multi-hundred-MB JSON parse.
	if (!building && stateChanging) {
		const length = Number(event.request.headers.get('content-length') ?? '0');
		if (Number.isFinite(length) && length > 0) {
			const limit =
				pathname.startsWith('/admin') || pathname.startsWith('/api/admin')
					? MAX_UPLOAD_REQUEST_BYTES
					: pathname === '/api/user/profile' || pathname === '/broadcasts/new'
						? MAX_PROFILE_REQUEST_BYTES
						: MAX_STATE_CHANGE_BYTES;
			if (length > limit) {
				return new Response('Payload Too Large', { status: 413 });
			}
		}
	}

	const isUploadRequest =
		event.request.method === 'POST' &&
		(pathname.startsWith('/admin') || pathname.startsWith('/api/admin'));
	if (isUploadRequest) {
		const length = Number(event.request.headers.get('content-length') ?? '0');
		if (Number.isFinite(length) && length > MAX_UPLOAD_REQUEST_BYTES) {
			return new Response('Payload Too Large', { status: 413 });
		}
		if (!allowUpload(event)) {
			return new Response('Too Many Requests', {
				status: 429,
				headers: { 'Retry-After': '60' }
			});
		}
	}

	if (!building && pathname.startsWith('/api/books')) {
		await ensureDefaultBooks().catch(() => {});
	}

	if (!building) startCryptoDonationScanner();

	const session = await auth.api.getSession({ headers: event.request.headers });

	if (session) {
		event.locals.session = session.session;
		const rawUser = session.user as typeof session.user & {
			customName?: string | null;
			customAvatar?: string | null;
		};
		event.locals.user = {
			...rawUser,
			name: rawUser.customName?.trim() || rawUser.name,
			image: rawUser.customAvatar?.trim() || rawUser.image
		};

		if (!building) {
			const subscription = await getSubscriptionRecord(session.user.id).catch(() => null);
			if (subscription?.blockedAt) {
				await db
					.delete(sessionTable)
					.where(eq(sessionTable.userId, session.user.id))
					.catch(() => {});
				for (const name of ['better-auth.session_token', '__Secure-better-auth.session_token']) {
					event.cookies.delete(name, { path: '/' });
				}
				if (event.url.pathname.startsWith('/api/')) {
					return json({ error: 'Аккаунт заблокирован' }, { status: 403 });
				}
				throw redirect(303, '/auth?blocked=1');
			}
		}
	}

	if (!building && !session) {
		const protectedPage =
			PROTECTED_PAGES.has(pathname) ||
			pathname === '/admin' ||
			pathname.startsWith('/admin/') ||
			pathname === '/broadcasts/new' ||
			pathname.startsWith('/broadcasts/new/');
		if (protectedPage) {
			const from = pathname + event.url.search;
			throw redirect(303, `/auth?from=${encodeURIComponent(from)}`);
		}
	}

	const response = await svelteKitHandler({ event, resolve, auth, building });
	// Baseline security headers; inline Umami/bootstrap scripts still require
	// 'unsafe-inline' until moved behind a per-request nonce.
	response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
	response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
	response.headers.set(
		'Content-Security-Policy',
		[
			"default-src 'self'",
			"script-src 'self' 'unsafe-inline' https:",
			"style-src 'self' 'unsafe-inline'",
			"img-src 'self' data: blob: https:",
			"media-src 'self' blob: https:",
			"connect-src 'self' https:",
			"font-src 'self' data:",
			"frame-src 'self' https://t.me https://telegram.org",
			"object-src 'none'",
			"base-uri 'self'",
			"form-action 'self' https://t.me",
			"frame-ancestors 'none'"
		].join('; ')
	);
	return response;
};

const baseHandle: Handle = handleBetterAuth;

export const handle: Handle = async ({ event, resolve }) => {
	const startedAt = performance.now();
	const response = await baseHandle({ event, resolve });
	recordHttpRequest(response.status, performance.now() - startedAt);
	if (event.url.pathname === '/api/user/sync') recordSyncRequest(response.status);
	return response;
};
