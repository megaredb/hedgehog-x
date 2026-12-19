import { json } from '@sveltejs/kit';
import { createRateLimiter } from '$lib/server/rate-limit';
import { isTrustedRequest } from '$lib/server/request-origin';
import { recordAppError } from '$lib/server/error-logs';
import type { RequestHandler } from './$types';

const limiter = createRateLimiter(20, 60_000);
const MAX_BODY_BYTES = 32 * 1024;

export const POST: RequestHandler = async ({ request, locals, url, getClientAddress }) => {
	if (!isTrustedRequest(request, url)) {
		return json({ error: 'Invalid origin' }, { status: 403 });
	}

	let clientKey = locals.user?.id ? `u:${locals.user.id}` : 'ip:unknown';
	if (!locals.user?.id) {
		try {
			clientKey = `ip:${getClientAddress()}`;
		} catch {
			// Fallback bucket when client IP is unavailable.
		}
	}
	if (!limiter.allow(clientKey)) {
		return json({ error: 'Too many requests' }, { status: 429, headers: { 'Retry-After': '60' } });
	}

	const rawLength = Number(request.headers.get('content-length') ?? '0');
	if (Number.isFinite(rawLength) && rawLength > MAX_BODY_BYTES) {
		return json({ error: 'Payload too large' }, { status: 413 });
	}

	let payload: Record<string, unknown>;
	try {
		const raw = await request.text();
		if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
			return json({ error: 'Payload too large' }, { status: 413 });
		}
		const parsed = JSON.parse(raw);
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
			return json({ error: 'Invalid payload' }, { status: 400 });
		}
		payload = parsed as Record<string, unknown>;
	} catch {
		return json({ error: 'Invalid JSON' }, { status: 400 });
	}

	const source = payload.source === 'media' ? 'media' : 'client';
	const allowedMediaMethods = new Set(['IMAGE', 'AUDIO', 'VIDEO', 'FILE']);
	const rawMethod =
		typeof payload.method === 'string' ? payload.method.trim().toUpperCase() : undefined;
	const method =
		source === 'media' && rawMethod && allowedMediaMethods.has(rawMethod) ? rawMethod : undefined;

	await recordAppError({
		source,
		level: payload.level === 'warn' ? 'warn' : 'error',
		message: payload.message,
		stack: payload.stack,
		route: payload.route,
		url: payload.url,
		method,
		status: payload.status,
		userId: locals.user?.id ?? null,
		userAgent: request.headers.get('user-agent')
	});

	return json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
};
