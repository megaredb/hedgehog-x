import { env } from '$env/dynamic/private';

/** Canonical public origin; never derived from an untrusted Host header when configured. */
export function publicOrigin(fallback: URL): string {
	const configured = env.ORIGIN?.trim();
	if (configured) return configured.replace(/\/$/, '');
	const appHost = env.APP_HOST?.trim();
	if (appHost) return 'https://' + appHost.replace(/\/$/, '');
	return fallback.origin;
}
