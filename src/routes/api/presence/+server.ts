import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { requireAdmin } from '$lib/server/admin';
import { getPresenceSummary, getRegisteredPresence, touchPresence } from '$lib/server/presence';
import { createRateLimiter } from '$lib/server/rate-limit';
import { isTrustedRequest } from '$lib/server/request-origin';
import {
	PRESENCE_CLIENT_ID_PATTERN,
	PRESENCE_COOKIE_NAME,
	PRESENCE_TITLE_MAX,
	type PresenceAdminResponse,
	type PresenceHeartbeatResponse
} from '$lib/shared/lib/presence';
import type { RequestHandler } from './$types';

const MAX_HEARTBEAT_BODY_CHARS = 4096;
const RATE_WINDOW_MS = 60_000;
const HEARTBEAT_LIMIT_PER_IDENTITY = 60;
const HEARTBEAT_LIMIT_PER_IP = 300;
const ADMIN_READ_LIMIT = 120;
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const ANONYMOUS_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

const heartbeatLimiter = createRateLimiter(HEARTBEAT_LIMIT_PER_IDENTITY, RATE_WINDOW_MS, {
	maxEntries: 10_000
});
const heartbeatIpLimiter = createRateLimiter(HEARTBEAT_LIMIT_PER_IP, RATE_WINDOW_MS, {
	maxEntries: 10_000
});
const adminReadLimiter = createRateLimiter(ADMIN_READ_LIMIT, RATE_WINDOW_MS, { maxEntries: 2_000 });

const heartbeatSchema = z.object({
	clientId: z.string().regex(PRESENCE_CLIENT_ID_PATTERN).optional(),
	track: z
		.object({
			title: z.string().trim().min(1).max(PRESENCE_TITLE_MAX),
			kind: z.enum(['chapter', 'broadcast', 'clip']),
			isPlaying: z.boolean()
		})
		.nullable()
		.optional()
});

const NO_STORE_HEADERS = { 'Cache-Control': 'private, no-store' };

function rateLimited(): Response {
	return json(
		{ error: 'Слишком много запросов присутствия' },
		{ status: 429, headers: { ...NO_STORE_HEADERS, 'Retry-After': '60' } }
	);
}

function isAnonymousId(value: string | undefined): value is string {
	return typeof value === 'string' && ANONYMOUS_ID_PATTERN.test(value);
}

export const POST: RequestHandler = async ({ request, locals, cookies, url, getClientAddress }) => {
	if (!isTrustedRequest(request, url)) {
		return json(
			{ error: 'Недопустимый источник запроса' },
			{ status: 403, headers: NO_STORE_HEADERS }
		);
	}

	let ip = 'unknown';
	try {
		ip = getClientAddress();
	} catch {
		// Non-HTTP/test contexts have no client address.
	}
	if (!heartbeatIpLimiter.allow(ip)) return rateLimited();

	// The account always comes from the session; the body cannot claim a userId.
	const userId = locals.user?.id ?? null;
	const existingCookie = cookies.get(PRESENCE_COOKIE_NAME);
	let anonymousId: string | null = null;
	if (!userId) {
		anonymousId = isAnonymousId(existingCookie) ? existingCookie : crypto.randomUUID();
		if (anonymousId !== existingCookie) {
			cookies.set(PRESENCE_COOKIE_NAME, anonymousId, {
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				secure: url.protocol === 'https:',
				maxAge: COOKIE_MAX_AGE
			});
		}
	} else if (isAnonymousId(existingCookie)) {
		// Passed only so touchPresence can drop the stale anonymous entry after sign-in.
		anonymousId = existingCookie;
	}
	const rateKey = userId ? 'u:' + userId : 'a:' + (anonymousId ?? '');
	if (!heartbeatLimiter.allow(rateKey)) return rateLimited();

	const declaredLength = Number(request.headers.get('content-length') ?? '0');
	if (Number.isFinite(declaredLength) && declaredLength > MAX_HEARTBEAT_BODY_CHARS) {
		return json({ error: 'Слишком большой запрос' }, { status: 413, headers: NO_STORE_HEADERS });
	}

	let text: string;
	try {
		text = await request.text();
	} catch {
		return json(
			{ error: 'Не удалось прочитать тело запроса' },
			{ status: 400, headers: NO_STORE_HEADERS }
		);
	}
	if (text.length > MAX_HEARTBEAT_BODY_CHARS) {
		return json({ error: 'Слишком большой запрос' }, { status: 413, headers: NO_STORE_HEADERS });
	}

	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		return json({ error: 'Некорректный JSON' }, { status: 400, headers: NO_STORE_HEADERS });
	}
	const parsed = heartbeatSchema.safeParse(raw);
	if (!parsed.success) {
		return json(
			{ error: 'Некорректные данные запроса' },
			{ status: 400, headers: NO_STORE_HEADERS }
		);
	}

	await touchPresence({
		userId,
		anonymousId,
		clientId: parsed.data.clientId ?? null,
		track: parsed.data.track ?? null
	});
	const payload: PresenceHeartbeatResponse = { ok: true, serverNow: Date.now() };
	return json(payload, { headers: NO_STORE_HEADERS });
};

export const GET: RequestHandler = async ({ locals }) => {
	const user = requireAdmin(locals);
	if (!adminReadLimiter.allow(user.id)) return rateLimited();
	const now = Date.now();
	const payload: PresenceAdminResponse = {
		summary: await getPresenceSummary(now),
		users: await getRegisteredPresence(now),
		serverNow: now
	};
	return json(payload, { headers: NO_STORE_HEADERS });
};
