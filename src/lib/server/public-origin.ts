import { env } from '$env/dynamic/private';

function normalizedHostname(host: string | undefined): string | null {
	const trimmed = host
		?.trim()
		.replace(/^https?:\/\//i, '')
		.replace(/\/+$/, '');
	if (!trimmed) return null;
	try {
		return new URL('https://' + trimmed).hostname.toLowerCase();
	} catch {
		return null;
	}
}

/** Canonical public origin; never derived from an untrusted Host header when configured. */
export function publicOrigin(fallback: URL, request?: Request): string {
	// Wallets fetch the manifest and sign ton_proof against the manifest's
	// `url` host. Both public mirror hosts are trusted; keep each one on its
	// own origin instead of pinning RU pages to the primary host (which may
	// be unreachable from the user's network).
	const forwardedHost = request?.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
	const requestHost = forwardedHost || request?.headers.get('host')?.trim();
	const requestedHostname = normalizedHostname(requestHost);
	if (requestedHostname) {
		const publicHostnames = [env.APP_HOST, env.APP_HOST_RU]
			.map(normalizedHostname)
			.filter((hostname): hostname is string => hostname !== null);
		if (publicHostnames.includes(requestedHostname)) {
			try {
				return `${fallback.protocol}//${new URL(fallback.protocol + '//' + requestHost).host}`;
			} catch {
				// Fall through to the configured canonical origin.
			}
		}
	}
	const configured = env.ORIGIN?.trim();
	if (configured) return configured.replace(/\/$/, '');
	const appHost = env.APP_HOST?.trim();
	if (appHost) return 'https://' + appHost.replace(/\/$/, '');
	return fallback.origin;
}
