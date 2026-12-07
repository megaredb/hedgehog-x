import { error } from '@sveltejs/kit';

function hostOf(value: string): string | null {
	try {
		return new URL(value).host;
	} catch {
		return null;
	}
}

/**
 * True when a state-changing request comes from this application.
 * Browsers send Origin for POST/PATCH/DELETE; Sec-Fetch-Site is a fallback.
 */
export function isTrustedRequest(request: Request, url: URL): boolean {
	const origin = request.headers.get('origin');
	const secFetchSite = request.headers.get('sec-fetch-site');

	if (!origin) {
		return (
			secFetchSite === 'same-origin' || secFetchSite === 'same-site' || secFetchSite === 'none'
		);
	}

	const originHost = hostOf(origin);
	if (!originHost) return false;

	const allowed = new Set<string>([url.host]);
	const host = request.headers.get('host');
	if (host) allowed.add(host);
	const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
	if (forwardedHost) allowed.add(forwardedHost);

	return allowed.has(originHost);
}

export function requireSameOrigin(request: Request, url: URL): void {
	if (!isTrustedRequest(request, url)) {
		throw error(403, 'Запрос с недопустимого источника');
	}
}
