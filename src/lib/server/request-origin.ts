import { error } from '@sveltejs/kit';

function hostOf(value: string): string | null {
	try {
		return new URL(value).host;
	} catch {
		return null;
	}
}

/**
 * Adapter-node reads `x-forwarded-host` only when HOST_HEADER explicitly trusts
 * it (our reverse-proxy deployments). Without that opt-in the header is just a
 * client-controlled string and must never widen the origin allowlist.
 */
function forwardedHostIsTrusted(): boolean {
	return (process.env.HOST_HEADER ?? '').trim().toLowerCase() === 'x-forwarded-host';
}

/**
 * True when a state-changing request comes from this application.
 * Browsers send Origin for POST/PATCH/DELETE; Sec-Fetch-Site is a fallback.
 *
 * The fallback accepts only same-origin and user-initiated (none) requests.
 * `same-site` is deliberately rejected: the session cookie is scoped to the
 * parent domain, so a sibling subdomain is same-site but NOT same-origin.
 */
export function isTrustedRequest(request: Request, url: URL): boolean {
	const origin = request.headers.get('origin');
	const secFetchSite = request.headers.get('sec-fetch-site');

	if (!origin) {
		return secFetchSite === 'same-origin' || secFetchSite === 'none';
	}

	const originHost = hostOf(origin);
	if (!originHost) return false;

	const allowed = new Set<string>([url.host]);
	const host = request.headers.get('host')?.trim();
	if (host) allowed.add(host);
	if (forwardedHostIsTrusted()) {
		const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
		if (forwardedHost) allowed.add(forwardedHost);
	}

	return allowed.has(originHost);
}

export function requireSameOrigin(request: Request, url: URL): void {
	if (!isTrustedRequest(request, url)) {
		throw error(403, 'Запрос с недопустимого источника');
	}
}
