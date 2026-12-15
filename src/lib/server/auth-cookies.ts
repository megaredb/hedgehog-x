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
