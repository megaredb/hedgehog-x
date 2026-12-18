let configuredCookieDomain: string | null = null;
let configuredCookiePrefix: string | null = null;

export const UI_THEME_COOKIE = 'hedgehog_theme';
export const SIDEBAR_COLLAPSED_COOKIE = 'sidebar_collapsed';
const MAX_AGE_SECONDS = 31_536_000;
const DEFAULT_PREFIX = 'better-auth';

export function configureUiCookieDomain(domain: string | null | undefined): void {
	const trimmed = domain?.trim();
	configuredCookieDomain = trimmed && trimmed.length > 0 ? trimmed : null;
}

export function configureUiCookiePrefix(prefix: string | null | undefined): void {
	const trimmed = prefix?.trim().replace(/[^a-zA-Z0-9_-]/g, '');
	configuredCookiePrefix =
		trimmed && trimmed.length > 0 && trimmed !== DEFAULT_PREFIX ? trimmed : null;
}

export function getUiCookieDomain(): string | null {
	return configuredCookieDomain;
}

export function getUiCookiePrefix(): string | null {
	return configuredCookiePrefix;
}

export function resolveUiCookieName(baseName: string): string {
	return configuredCookiePrefix ? `${configuredCookiePrefix}_${baseName}` : baseName;
}

function readRawCookie(name: string): string | null {
	if (typeof document === 'undefined') return null;
	try {
		const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]+)`));
		return match ? decodeURIComponent(match[1]) : null;
	} catch {
		return null;
	}
}

export function readUiCookie(name: string): string | null {
	const prefixed = resolveUiCookieName(name);
	const val = readRawCookie(prefixed);
	if (val !== null) return val;
	return prefixed !== name ? readRawCookie(name) : null;
}

export function buildUiCookieString(
	name: string,
	value: string,
	options: { domain?: string | null; secure?: boolean } = {}
): string {
	const parts = [
		`${name}=${encodeURIComponent(value)}`,
		'path=/',
		`max-age=${MAX_AGE_SECONDS}`,
		'SameSite=Lax'
	];
	const domain = options.domain?.trim();
	if (domain) parts.push(`domain=${domain}`);
	if (options.secure) parts.push('Secure');
	return parts.join(';');
}

export function writeUiCookie(name: string, value: string): void {
	if (typeof document === 'undefined') return;
	const secure = typeof window !== 'undefined' && window.location?.protocol === 'https:';
	const targetName = resolveUiCookieName(name);
	try {
		if (configuredCookieDomain) {
			// Clear any narrower host-only cookie first so the parent-domain cookie wins.
			document.cookie = `${targetName}=;path=/;max-age=0;SameSite=Lax`;
			if (targetName !== name) {
				document.cookie = `${name}=;path=/;max-age=0;SameSite=Lax`;
			}
		}
		document.cookie = buildUiCookieString(targetName, value, {
			domain: configuredCookieDomain,
			secure
		});
	} catch {
		// Cookies can be blocked or unavailable in restricted browser contexts.
	}
}

/**
 * Backfills parent-domain UI cookies from existing localStorage values when
 * the cookie is not set yet, so preferences already chosen on one subdomain
 * carry over immediately to paired subdomains.
 */
export function backfillUiCookies(): void {
	if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
	try {
		if (!readRawCookie(resolveUiCookieName(UI_THEME_COOKIE))) {
			const theme = localStorage.getItem('hedgehog:theme');
			if (theme === 'light' || theme === 'dark' || theme === 'system') {
				writeUiCookie(UI_THEME_COOKIE, theme);
			}
		}
		if (!readRawCookie(resolveUiCookieName(SIDEBAR_COLLAPSED_COOKIE))) {
			const collapsed = localStorage.getItem('hedgehog:sidebar_collapsed');
			if (collapsed === '1' || collapsed === '0') {
				writeUiCookie(SIDEBAR_COLLAPSED_COOKIE, collapsed);
			}
		}
	} catch {
		// Ignore private storage errors.
	}
}
