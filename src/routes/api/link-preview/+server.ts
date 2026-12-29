import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { env as privateEnv } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { hasBroadcastAccess } from '$lib/server/broadcasts';
import { fetchLinkPreview, isAllowedPreviewUrl } from '$lib/server/og-preview';
import { createRateLimiter } from '$lib/server/rate-limit';
import { requireJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const previewBodySchema = z.looseObject({ url: z.unknown().optional() });

const previewRateLimiter = createRateLimiter(20, 60_000, { maxEntries: 2_000 });

function allowUserPreview(userId: string): boolean {
	return previewRateLimiter.allow(userId);
}

function parseHostname(raw: string | undefined): string | null {
	if (!raw) return null;
	const trimmed = raw.trim();
	if (!trimmed) return null;
	try {
		const parsed = new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`);
		return parsed.hostname.toLowerCase() || null;
	} catch {
		return null;
	}
}

function resolveTrustedHost(fallbackHostname: string): string {
	const fromPublic = parseHostname(publicEnv.PUBLIC_SITE_URL);
	if (fromPublic) return fromPublic;

	const fromAuth = parseHostname(privateEnv.BETTER_AUTH_URL);
	if (fromAuth) return fromAuth;

	if (privateEnv.BETTER_AUTH_ALLOWED_HOSTS) {
		const firstAllowed = privateEnv.BETTER_AUTH_ALLOWED_HOSTS.split(',')
			.map((item) => parseHostname(item))
			.find((host): host is string => Boolean(host));
		if (firstAllowed) return firstAllowed;
	}

	return fallbackHostname;
}

export const POST: RequestHandler = async ({ locals, request, url }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	if (!(await hasBroadcastAccess(locals.user))) {
		throw error(403, 'Нужна подписка');
	}
	if (!allowUserPreview(locals.user.id)) {
		throw error(429, 'Слишком много запросов');
	}

	const payload = await requireJsonBody(request, previewBodySchema);
	const raw = typeof payload.url === 'string' ? payload.url.trim() : '';
	if (!raw) throw error(400, 'Ссылка не указана');

	const trustedHost = resolveTrustedHost(url.hostname);
	try {
		new URL(raw);
	} catch {
		throw error(400, 'Некорректная ссылка');
	}
	if (!isAllowedPreviewUrl(raw, trustedHost)) {
		throw error(400, 'Ссылка не разрешена');
	}

	const preview = await fetchLinkPreview(raw, trustedHost);
	return json({ preview });
};
