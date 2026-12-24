import { json, redirect, type Handle, type RequestEvent } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { session as sessionTable } from '$lib/server/db';
import { building, dev } from '$app/environment';
import { auth } from '$lib/server/auth';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { recordHttpRequest, recordSyncRequest, recordServerError } from '$lib/server/metrics';
import { recordAppError } from '$lib/server/error-logs';
import { createLogger } from '$lib/shared/lib/logger';
import { createRateLimiter } from '$lib/server/rate-limit';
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
import { env as publicEnv } from '$env/dynamic/public';
import { isBlockedUser } from '$lib/server/blocked-gate';
import { isAdminRole } from '$lib/server/admin';
import { isAdminApiSurface } from '$lib/server/admin-access';
import {
	appendCspSources,
	configuredUmamiOrigins,
	mediaConnectOrigins
} from '$lib/server/csp-policy';
import { loadMirrors } from '$lib/server/site-settings';
import {
	exceedsBodyLimit,
	guardRequestBody,
	MAX_PROFILE_REQUEST_BYTES,
	readBoundedBytes,
	requestBodyLimitForPath,
	requestWithBody,
	type GuardedRequestBody
} from '$lib/server/request-body';

const log = createLogger('App');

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

const UPLOAD_RATE_WINDOW_MS = 60_000;
const UPLOAD_RATE_MAX = 30;
const uploadLimiter = createRateLimiter(UPLOAD_RATE_MAX, UPLOAD_RATE_WINDOW_MS, {
	maxEntries: 1_000
});

function allowUpload(event: RequestEvent): boolean {
	let key = 'unknown';
	try {
		key = event.getClientAddress();
	} catch {
		// Keep the shared fallback bucket for non-HTTP test contexts.
	}
	return uploadLimiter.allow(key);
}

const PROTECTED_PAGES = new Set(['/history', '/notifications']);

function adminApiNotFound(): Response {
	return json(
		{ error: 'Страница не найдена' },
		{ status: 404, headers: { 'Cache-Control': 'private, no-store' } }
	);
}

/**
 * SvelteKit generates the CSP header (and per-request script nonce) from the
 * static allowlist in vite.config.ts. Add only runtime-configured origins:
 * Umami hosts from PUBLIC_UMAMI_* and media/CDN/R2 hosts for fetch() downloads,
 * TGS fetch and direct-to-R2 multipart uploads.
 */
async function addRuntimeCspOrigins(response: Response): Promise<void> {
	const header = response.headers.get('content-security-policy');
	if (!header) return;
	// `$env/dynamic/private` excludes PUBLIC_* variables; read them from the
	// public runtime env so configured Umami hosts are actually allowed.
	const umami = configuredUmamiOrigins({ ...env, ...publicEnv });
	let mirrorHosts: string[] = [];
	try {
		mirrorHosts = (await loadMirrors()).map((mirror) => mirror.host);
	} catch {
		// The DB may be briefly unavailable; static/env hosts still apply.
	}
	const media = mediaConnectOrigins(env, mirrorHosts);
	if (umami.length === 0 && media.length === 0) return;
	response.headers.set(
		'content-security-policy',
		appendCspSources(header, {
			'script-src': umami,
			'connect-src': [...umami, ...media]
		})
	);
}

/**
 * Dev-only: the UI board embeds real routes in iframes to show their own
 * viewport and breakpoints. Allow same-origin framing only for iframe
 * navigations referred from `/dev/ui-board`, so no other page or request
 * gets the relaxed policy.
 */
function allowDevBoardFraming(event: RequestEvent, response: Response): void {
	if (event.request.headers.get('sec-fetch-dest') !== 'iframe') return;
	const referer = event.request.headers.get('referer');
	if (!referer) return;
	let refererUrl: URL;
	try {
		refererUrl = new URL(referer);
	} catch {
		return;
	}
	// Behind Traefik TLS terminates before Vite, so event.url may be http while
	// the browser's same-origin Referer is https. Compare host (not scheme); this
	// helper still runs only in dev and only for /dev/ui-board iframe navigations.
	if (refererUrl.host !== event.url.host) return;
	if (refererUrl.pathname !== '/dev/ui-board' && !refererUrl.pathname.startsWith('/dev/ui-board/'))
		return;
	response.headers.set('X-Frame-Options', 'SAMEORIGIN');
	const csp = response.headers.get('content-security-policy');
	if (csp) {
		response.headers.set(
			'content-security-policy',
			csp.replace("frame-ancestors 'none'", "frame-ancestors 'self'")
		);
	}
}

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
	// Content-Length is only a fast pre-check: the actual byte count is enforced
	// below (buffered for small bodies, streaming for admin uploads) because
	// chunked / HTTP2 requests can omit or spoof the header.
	let bodyGuard: GuardedRequestBody | null = null;
	if (!building && stateChanging) {
		const limit = requestBodyLimitForPath(pathname);
		if (exceedsBodyLimit(event.request, limit)) {
			return new Response('Payload Too Large', { status: 413 });
		}
		if (event.request.body) {
			if (limit <= MAX_PROFILE_REQUEST_BYTES) {
				const bounded = await readBoundedBytes(event.request, limit);
				if (!bounded.ok) return new Response('Payload Too Large', { status: 413 });
				event.request = requestWithBody(event.request, bounded.bytes);
			} else {
				bodyGuard = guardRequestBody(event.request, limit);
				event.request = bodyGuard.request;
			}
		}
	}

	const isUploadRequest =
		event.request.method === 'POST' &&
		(pathname.startsWith('/admin') || pathname.startsWith('/api/admin'));
	if (isUploadRequest) {
		if (!allowUpload(event)) {
			return new Response('Too Many Requests', {
				status: 429,
				headers: { 'Retry-After': '60' }
			});
		}
	}

	if (!building) startCryptoDonationScanner();

	const cookiePrefix = normalizeCookiePrefix(env.BETTER_AUTH_COOKIE_PREFIX);
	const rawCookieDomain = normalizeCookieDomain(env.BETTER_AUTH_COOKIE_DOMAIN);
	const activeCookieDomain = cookieDomainAppliesToHost(rawCookieDomain, event.url.hostname)
		? rawCookieDomain
		: undefined;

	const skipSessionLookup =
		pathname.startsWith('/api/media/') ||
		pathname === '/api/books' ||
		pathname.startsWith('/api/books/') ||
		pathname === '/health' ||
		pathname === '/robots.txt' ||
		pathname === '/sitemap.xml' ||
		pathname === '/tonconnect-manifest.json';

	const session = skipSessionLookup
		? null
		: await auth.api.getSession({ headers: event.request.headers });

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
		if (!building && isAdminApiSurface(pathname) && !isAdminRole(event.locals.user.role)) {
			return adminApiNotFound();
		}

		if (!building) {
			let blocked: boolean;
			try {
				blocked = await isBlockedUser(session.user.id);
			} catch (error) {
				// Fail closed: an unavailable block gate must never look like an
				// unblocked account, and the failure is not cached.
				log.error('Blocked-account check failed', error);
				const headers = { 'Cache-Control': 'private, no-store', 'Retry-After': '5' };
				if (event.url.pathname.startsWith('/api/')) {
					return json(
						{ error: 'Не удалось проверить доступ. Попробуйте позже' },
						{ status: 503, headers }
					);
				}
				return new Response('Сервис временно недоступен', { status: 503, headers });
			}
			if (blocked) {
				await db
					.delete(sessionTable)
					.where(eq(sessionTable.userId, session.user.id))
					.catch(() => {});
				clearSessionCookies(event.cookies, cookiePrefix, activeCookieDomain);
				if (event.url.pathname.startsWith('/api/')) {
					return json({ error: 'Аккаунт заблокирован' }, { status: 403 });
				}
				throw redirect(303, '/auth?blocked=1');
			}
		}
	}
	if (!building && isAdminApiSurface(pathname) && !isAdminRole(event.locals.user?.role)) {
		return adminApiNotFound();
	}

	if (!building && !session) {
		const protectedPage =
			PROTECTED_PAGES.has(pathname) ||
			pathname === '/broadcasts/new' ||
			pathname.startsWith('/broadcasts/new/');
		if (protectedPage) {
			const from = pathname + event.url.search;
			throw redirect(303, `/auth?from=${encodeURIComponent(from)}`);
		}
	}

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

	let response: Response;
	try {
		response = await svelteKitHandler({
			event,
			resolve: wrappedResolve,
			auth,
			building
		});
	} catch (error) {
		// Oversized streamed bodies make the route's read fail; report them as 413
		// instead of letting the generic error handler turn it into a 500.
		if (bodyGuard?.exceeded()) return new Response('Payload Too Large', { status: 413 });
		throw error;
	}
	if (bodyGuard?.exceeded()) return new Response('Payload Too Large', { status: 413 });

	// On sign-out, expire both parent-domain cookies and any legacy host-only
	// session cookies so stale host-only cookies cannot keep a user signed in
	// on a paired subdomain.
	if (!building && event.request.method === 'POST' && pathname === '/api/auth/sign-out') {
		clearSessionCookies(event.cookies, cookiePrefix, activeCookieDomain);
	}
	// Baseline security headers. Inline scripts are covered by the per-request
	// CSP nonce generated by kit.csp; runtime Umami/media origins are appended
	// below without touching that nonce.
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
	// scripts receive a per-request nonce. Never replace the header here — only
	// append runtime origins to the existing directives.
	if (!building) await addRuntimeCspOrigins(response);
	// The dev-only UI board frames real routes to inspect their own viewport.
	// Relax framing only for iframe navigations coming from `/dev/ui-board`;
	// production keeps `X-Frame-Options: DENY` and `frame-ancestors 'none'`.
	if (dev) allowDevBoardFraming(event, response);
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
