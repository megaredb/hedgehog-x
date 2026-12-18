import type { Cookies } from '@sveltejs/kit';

export const DEFAULT_COOKIE_PREFIX = 'better-auth';

export function normalizeCookiePrefix(raw: string | undefined): string {
	const trimmed = raw?.trim();
	if (!trimmed) return DEFAULT_COOKIE_PREFIX;
	return trimmed.replace(/[^a-zA-Z0-9_-]/g, '') || DEFAULT_COOKIE_PREFIX;
}

export function normalizeCookieDomain(raw: string | undefined): string | undefined {
	const trimmed = raw?.trim();
	return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Returns true when a configured parent cookie domain (e.g. `.hedgehog-inc.one`)
 * is valid for the current request hostname. Prevents setting or reading broken
 * domain-scoped cookies on `localhost` or preview tunnel hosts.
 */
export function cookieDomainAppliesToHost(
	cookieDomain: string | undefined | null,
	hostname: string | undefined | null
): boolean {
	const domain = normalizeCookieDomain(cookieDomain ?? undefined);
	const host = hostname?.trim().toLowerCase();
	if (!domain || !host) return false;
	const bareDomain = domain.replace(/^\.+/, '').toLowerCase();
	if (!bareDomain) return false;
	return host === bareDomain || host.endsWith(`.${bareDomain}`);
}

export function prefixedUiCookieName(baseName: string, prefix = DEFAULT_COOKIE_PREFIX): string {
	const normalized = normalizeCookiePrefix(prefix);
	if (normalized === DEFAULT_COOKIE_PREFIX) return baseName;
	return `${normalized}_${baseName}`;
}

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function sessionCookieNames(prefix = DEFAULT_COOKIE_PREFIX): string[] {
	const normalized = normalizeCookiePrefix(prefix);
	const names = new Set([
		`${normalized}.session_token`,
		`__Secure-${normalized}.session_token`,
		`${normalized}.session_data`,
		`__Secure-${normalized}.session_data`
	]);
	if (normalized !== DEFAULT_COOKIE_PREFIX) {
		names.add(`${DEFAULT_COOKIE_PREFIX}.session_token`);
		names.add(`__Secure-${DEFAULT_COOKIE_PREFIX}.session_token`);
		names.add(`${DEFAULT_COOKIE_PREFIX}.session_data`);
		names.add(`__Secure-${DEFAULT_COOKIE_PREFIX}.session_data`);
	}
	return [...names];
}

export function hasSessionCookieHeader(
	cookieHeader: string | null | undefined,
	prefix = DEFAULT_COOKIE_PREFIX
): boolean {
	if (!cookieHeader) return false;
	const normalized = normalizeCookiePrefix(prefix);
	const prefixes =
		normalized === DEFAULT_COOKIE_PREFIX
			? [DEFAULT_COOKIE_PREFIX]
			: [normalized, DEFAULT_COOKIE_PREFIX];
	const pattern = new RegExp(
		`(?:^|;\\s*)(?:__Secure-)?(?:${prefixes.map(escapeRegExp).join('|')})[.-]session_token=`
	);
	return pattern.test(cookieHeader);
}

export function clearSessionCookies(
	cookies: Pick<Cookies, 'delete'>,
	prefix = DEFAULT_COOKIE_PREFIX,
	cookieDomain?: string
): void {
	const domain = normalizeCookieDomain(cookieDomain);
	for (const name of sessionCookieNames(prefix)) {
		cookies.delete(name, { path: '/' });
		if (domain) {
			cookies.delete(name, { path: '/', domain });
		}
	}
}
