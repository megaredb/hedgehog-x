let configuredCookieDomain: string | null = null;

export const UI_THEME_COOKIE = 'hedgehog_theme';
export const SIDEBAR_COLLAPSED_COOKIE = 'sidebar_collapsed';
const MAX_AGE_SECONDS = 31_536_000;

export function configureUiCookieDomain(domain: string | null | undefined): void {
	const trimmed = domain?.trim();
	configuredCookieDomain = trimmed && trimmed.length > 0 ? trimmed : null;
}

export function getUiCookieDomain(): string | null {
	return configuredCookieDomain;
}

export function readUiCookie(name: string): string | null {
	if (typeof document === 'undefined') return null;
	try {
		const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]+)`));
		return match ? decodeURIComponent(match[1]) : null;
	} catch {
		return null;
	}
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
	try {
		if (configuredCookieDomain) {
			// Clear any narrower host-only cookie first so the parent-domain cookie wins.
			document.cookie = `${name}=;path=/;max-age=0;SameSite=Lax`;
		}
		document.cookie = buildUiCookieString(name, value, {
			domain: configuredCookieDomain,
			secure
		});
	} catch {
		// Cookies can be blocked or unavailable in restricted browser contexts.
	}
}
