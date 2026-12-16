import { json, redirect, type Handle, type RequestEvent } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { session as sessionTable } from '$lib/server/db/auth.schema';
import { getSubscriptionRecord } from '$lib/server/subscriptions/entitlement';
import { building } from '$app/environment';
import { auth } from '$lib/server/auth';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { recordHttpRequest, recordSyncRequest, recordServerError } from '$lib/server/metrics';
import { recordAppError } from '$lib/server/error-logs';
import { createLogger } from '$lib/logger';
import { startCryptoDonationScanner } from '$lib/server/crypto-donations';
import { isTrustedRequest } from '$lib/server/request-origin';
import {
	clearSessionCookies,
	cookieDomainAppliesToHost,
	hasSessionCookieHeader,
	normalizeCookieDomain,
	normalizeCookiePrefix
} from '$lib/server/auth-cookies';
import { env } from '$env/dynamic/private';

const log = createLogger('App');

// Subscription lookup runs for every authenticated request; a short TTL keeps
// the blocked-account check without a DB round-trip on each navigation.
const blockedCache = new Map<string, { blocked: boolean; expiresAt: number }>();
const BLOCKED_TTL_MS = 10_000;

async function isBlockedUser(userId: string): Promise<boolean> {
	const now = Date.now();
	const cached = blockedCache.get(userId);
	if (cached && cached.expiresAt > now) return cached.blocked;
	const subscription = await getSubscriptionRecord(userId).catch(() => null);
	const blocked = Boolean(subscription?.blockedAt);
	if (blockedCache.size > 5000) {
		for (const [key, value] of blockedCache) {
			if (value.expiresAt <= now) blockedCache.delete(key);
		}
	}
	blockedCache.set(userId, { blocked, expiresAt: now + BLOCKED_TTL_MS });
	return blocked;
}

export const handleError = ({
	error,
	event,
	status
}: {
	error: unknown;
	event: RequestEvent;
	status?: number;
}) => {
	if (status === 404) {
		return { message: 'Страница не найдена' };
	}
	recordServerError();
	log.error(`Unhandled error on ${event.url.pathname}`, error);
	const err = error instanceof Error ? error : null;
	void recordAppError({
		source: 'server',
		level: 'error',
		message: err?.message ?? String(error ?? 'Unhandled server error'),
		stack: err?.stack ?? null,
		route: event.route?.id ?? event.url.pathname,
		url: `${event.url.pathname}${event.url.search}`,
		method: event.request.method,
		status: status ?? 500,
		userId: event.locals?.user?.id ?? null,
		userAgent: event.request.headers.get('user-agent')
	});
	return { message: 'Внутренняя ошибка сервера' };
};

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

const PROTECTED_PAGES = new Set(['/history']);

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
			const cookiePrefix = normalizeCookiePrefix(env.BETTER_AUTH_COOKIE_PREFIX);
			const hasSessionCookie = hasSessionCookieHeader(cookie, cookiePrefix);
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

	if (!building) startCryptoDonationScanner();

	const session = await auth.api.getSession({ headers: event.request.headers });

	if (session) {
		event.locals.session = session.session;
		const rawUser = session.user;
		const normalizedRole: 'user' | 'admin' | 'author' =
			rawUser.role === 'admin' || rawUser.role === 'author' ? rawUser.role : 'user';
		event.locals.user = {
			...rawUser,
			role: normalizedRole,
			name: rawUser.customName?.trim() || rawUser.name,
			image: rawUser.customAvatar?.trim() || rawUser.image
		};

		if (!building) {
			const blocked = await isBlockedUser(session.user.id);
			if (blocked) {
				await db
					.delete(sessionTable)
					.where(eq(sessionTable.userId, session.user.id))
					.catch(() => {});
				clearSessionCookies(
					event.cookies,
					normalizeCookiePrefix(env.BETTER_AUTH_COOKIE_PREFIX),
					normalizeCookieDomain(env.BETTER_AUTH_COOKIE_DOMAIN)
				);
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

	const cookiePrefix = normalizeCookiePrefix(env.BETTER_AUTH_COOKIE_PREFIX);
	const rawCookieDomain = normalizeCookieDomain(env.BETTER_AUTH_COOKIE_DOMAIN);
	const activeCookieDomain = cookieDomainAppliesToHost(rawCookieDomain, event.url.hostname)
		? rawCookieDomain
		: undefined;

	const wrappedResolve: Parameters<Handle>[0]['resolve'] = (ev, opts) =>
		resolve(ev, {
			...opts,
			transformPageChunk: ({ html, done }) => {
				const replaced = html.replace('%hedgehog.uiCookiePrefix%', cookiePrefix);
				return opts?.transformPageChunk
					? opts.transformPageChunk({ html: replaced, done })
					: replaced;
			}
		});

	const response = await svelteKitHandler({
		event,
		resolve: wrappedResolve,
		auth,
		building
	});

	// On sign-out, expire both parent-domain cookies and any legacy host-only
	// session cookies so stale host-only cookies cannot keep a user signed in
	// on a paired subdomain.
	if (!building && event.request.method === 'POST' && pathname === '/api/auth/sign-out') {
		clearSessionCookies(event.cookies, cookiePrefix, activeCookieDomain);
	}
	// Baseline security headers; inline Umami/bootstrap scripts still require
	// 'unsafe-inline' until moved behind a per-request nonce.
	response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
	response.headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
	if (env.DISALLOW_INDEXING === 'true') {
		response.headers.set('X-Robots-Tag', 'noindex, nofollow');
	}
	// Content-Security-Policy is generated by SvelteKit (kit.csp) so inline
	// scripts receive a per-request nonce. Setting it here as well would
	// duplicate the header and defeat the nonce.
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
