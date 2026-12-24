import { DEFAULT_SITE_MIRRORS, type SiteMirror } from '$lib/shared/types';

export type MirrorPreference = string;

export const MIRROR_STORAGE_KEY = 'hedgehog:mirror_preference';

export const PRIMARY_CDN_HOST = 'files.hedgehog-inc.one';
export const RU_CDN_HOST = 'ru-files.hedgehog-inc.one';
export const MEDIA_PROXY_PREFIX = '/api/media/';

let configuredMirrors: SiteMirror[] = structuredClone(DEFAULT_SITE_MIRRORS);
let mediaProxyEnabled = false;
let serverHostnameResolver: (() => string | undefined) | null = null;

/** Server-only: resolve the current request hostname without shared mutable state. */
export function setServerMirrorHostnameResolver(resolver: (() => string | undefined) | null): void {
	serverHostnameResolver = resolver;
}

/** Applies mirrors loaded from site settings for the current app session. */
export function configureMirrors(mirrors: SiteMirror[] | null | undefined): void {
	configuredMirrors =
		Array.isArray(mirrors) && mirrors.length > 0
			? mirrors.map((mirror) => ({ ...mirror }))
			: structuredClone(DEFAULT_SITE_MIRRORS);
}

/** Configures whether /api/media/* stays proxied through the app server instead of direct CDN. */
export function configureMediaProxy(enabled: boolean): void {
	mediaProxyEnabled = Boolean(enabled);
}

export function isMediaProxyEnabled(): boolean {
	return mediaProxyEnabled;
}

function hostnameOf(url: string): string | null {
	try {
		return new URL(url).hostname.toLowerCase();
	} catch {
		return null;
	}
}

/**
 * Older builds used a substring host replace. On ru-dev that could turn
 * `ru-dev-files.hedgehog-inc.one` into the invalid `ru-dev-ru-files...`.
 * Repair those already-persisted URLs so a browser reload heals them.
 */
function repairKnownMirrorHostname(hostname: string): string {
	const devRu = hostname.match(/^(ru-(?:dev|test)-)ru-files\.(.+)$/i);
	if (devRu) return `${devRu[1]}files.${devRu[2]}`;
	if (/^ru-ru-files\./i.test(hostname)) return hostname.replace(/^ru-ru-files\./i, 'ru-files.');
	return hostname;
}

function repairedUrl(url: string): string {
	const hostname = hostnameOf(url);
	if (!hostname) return url;
	const fixed = repairKnownMirrorHostname(hostname);
	if (fixed === hostname) return url;
	try {
		const parsed = new URL(url);
		parsed.hostname = fixed;
		return parsed.toString();
	} catch {
		return url;
	}
}

function mirrorForHostname(hostname: string): SiteMirror | undefined {
	return configuredMirrors.find(
		(mirror) => mirror.host && mirror.host.toLowerCase() === hostname.toLowerCase()
	);
}

/** Returns true when `hostname` matches any configured media mirror host. */
export function isKnownMirrorHost(hostname: string): boolean {
	return Boolean(hostname && mirrorForHostname(hostname));
}

function replaceHostname(url: string, hostname: string): string {
	try {
		const parsed = new URL(url);
		parsed.hostname = hostname;
		return parsed.toString();
	} catch {
		return url;
	}
}

export function getMirrorOptions(): Array<{
	value: 'auto' | string;
	label: string;
	description: string;
}> {
	return [
		{
			value: 'auto',
			label: 'Автоматически',
			description: 'Автоматически: выбор зеркала по домену и резервного источника при сбоях'
		},
		...configuredMirrors.filter((mirror) => mirror.enabled).map(mirrorOption)
	];
}

/** Maps a configured mirror to a select option (shared by getMirrorOptions and /settings). */
export function mirrorOption(mirror: SiteMirror): {
	value: string;
	label: string;
	description: string;
} {
	return {
		value: mirror.id,
		label: mirror.label,
		description: mirror.description || mirror.host
	};
}

/**
 * Checks if a hostname belongs to a Russian domain or file mirror.
 */
export function isRuHost(hostnameArg?: string): boolean {
	let hostname = hostnameArg;
	if (!hostname) {
		try {
			hostname =
				typeof window !== 'undefined' ? window.location.hostname : serverHostnameResolver?.();
		} catch {
			hostname = undefined;
		}
	}
	hostname = (hostname ?? '').toLowerCase();
	if (!hostname) return false;
	return (
		hostname.startsWith('ru.') ||
		hostname.startsWith('ru-') ||
		hostname.includes('.ru.') ||
		hostname.includes('ru-files') ||
		hostname.endsWith('.ru')
	);
}

/**
 * Returns the paired Main ↔ RU web hostname for seamless mirror switching,
 * or null for standalone/unknown hosts (e.g. plain localhost or IP addresses).
 *
 * Canonical pairs:
 * - hedgehog-inc.one <-> ru.hedgehog-inc.one
 * - dev.hedgehog-inc.one <-> ru-dev.hedgehog-inc.one
 * - test.hedgehog-inc.one <-> ru-test.hedgehog-inc.one
 * - hedgehog-inc.localhost <-> ru.hedgehog-inc.localhost (plus dev/test)
 */
export function getPairedMirrorHostname(hostname: string): string | null {
	const host = hostname.trim().toLowerCase();
	if (!host) return null;

	const envRuMatch = host.match(/^ru-(dev|test)\.(hedgehog-inc\.(?:one|localhost))$/);
	if (envRuMatch) return `${envRuMatch[1]}.${envRuMatch[2]}`;

	const legacyEnvRuMatch = host.match(/^ru\.(dev|test)\.(hedgehog-inc\.(?:one|localhost))$/);
	if (legacyEnvRuMatch) return `${legacyEnvRuMatch[1]}.${legacyEnvRuMatch[2]}`;

	const envMainMatch = host.match(/^(dev|test)\.(hedgehog-inc\.(?:one|localhost))$/);
	if (envMainMatch) return `ru-${envMainMatch[1]}.${envMainMatch[2]}`;

	const rootRuMatch = host.match(/^ru\.(hedgehog-inc\.(?:one|localhost))$/);
	if (rootRuMatch) return rootRuMatch[1];

	const rootMainMatch = host.match(/^(hedgehog-inc\.(?:one|localhost))$/);
	if (rootMainMatch) return `ru.${rootMainMatch[1]}`;

	return null;
}

/**
 * Builds the full destination URL on the paired Main ↔ RU mirror, preserving
 * scheme, port, path, query string, and hash.
 */
export function getPairedMirrorUrl(currentUrl: string | URL): string | null {
	try {
		const url = currentUrl instanceof URL ? new URL(currentUrl.href) : new URL(currentUrl);
		const targetHost = getPairedMirrorHostname(url.hostname);
		if (!targetHost) return null;
		url.hostname = targetHost;
		return url.toString();
	} catch {
		return null;
	}
}

function autoMirror(): SiteMirror | null {
	const enabled = configuredMirrors.filter((mirror) => mirror.enabled);
	if (enabled.length === 0) return null;
	if (isRuHost()) {
		return (
			enabled.find((mirror) => mirror.autoRole === 'ru') ??
			enabled.find((mirror) => mirror.autoRole === 'default') ??
			enabled[0]
		);
	}
	return enabled.find((mirror) => mirror.autoRole === 'default') ?? enabled[0];
}

function activeMirror(preference?: MirrorPreference): SiteMirror | null {
	const pref = preference ?? getMirrorPreference();
	if (pref === 'auto') return autoMirror();
	return configuredMirrors.find((mirror) => mirror.id === pref && mirror.enabled) ?? autoMirror();
}

/**
 * Retrieves the user's mirror preference from localStorage (or 'auto' by default).
 */
export function getMirrorPreference(): MirrorPreference {
	if (typeof localStorage === 'undefined') return 'auto';
	try {
		const stored = localStorage.getItem(MIRROR_STORAGE_KEY);
		if (stored && (stored === 'auto' || configuredMirrors.some((mirror) => mirror.id === stored))) {
			return stored;
		}
	} catch {
		// Ignore storage errors (private mode, etc.)
	}
	return 'auto';
}

/**
 * Stores the user's mirror preference in localStorage.
 */
export function setMirrorPreference(preference: MirrorPreference): void {
	if (typeof localStorage === 'undefined') return;
	try {
		localStorage.setItem(MIRROR_STORAGE_KEY, preference);
	} catch {
		// Ignore storage errors
	}
}

/**
 * Returns the currently active mirror CDN host according to the preference and domain detection.
 */
export function getActiveMirrorHost(preference?: MirrorPreference): string {
	return activeMirror(preference)?.host ?? PRIMARY_CDN_HOST;
}

/**
 * Resolves an audio or media URL according to the active mirror preference and domain detection.
 *
 * Rules:
 * - Empty/null/undefined returns empty string.
 * - Canonical `/api/media/<key>` URLs resolve directly to the active CDN mirror unless media proxy is enabled.
 * - Other relative URLs (e.g. `/audio/...`) or third-party URLs pass through unmodified.
 * - Any known mirror host is replaced with the active mirror host.
 * - In 'auto' mode the RU mirror is preferred on RU domains, otherwise the default mirror.
 */
export function resolveMediaUrl(
	url: string | null | undefined,
	preference?: MirrorPreference
): string {
	if (!url) return '';
	url = repairedUrl(url);

	if (url.startsWith(MEDIA_PROXY_PREFIX) && url.length > MEDIA_PROXY_PREFIX.length) {
		if (mediaProxyEnabled || url.includes('?')) return url;
		const active = activeMirror(preference);
		if (!active?.host) return url;
		const key = url.slice(MEDIA_PROXY_PREFIX.length).replace(/^\/+/, '');
		if (!key) return url;
		return `https://${active.host}/${key}`;
	}

	if (!url.startsWith('http://') && !url.startsWith('https://')) {
		return url;
	}

	const active = activeMirror(preference);
	if (!active) return url;

	const sourceHost = hostnameOf(url);
	const source = sourceHost ? mirrorForHostname(sourceHost) : undefined;
	if (source && source.host !== active.host) {
		return replaceHostname(url, active.host);
	}
	return url;
}

/**
 * Returns the fallback mirror URL for a given media URL, or null if not a known CDN URL.
 */
export function getFallbackMediaUrl(url: string | null | undefined): string | null {
	if (!url) return null;
	if (!url.startsWith('http://') && !url.startsWith('https://')) {
		return null;
	}
	url = repairedUrl(url);

	const enabled = configuredMirrors.filter((mirror) => mirror.enabled);
	const hostname = hostnameOf(url);
	const source = hostname
		? enabled.find((mirror) => mirror.host.toLowerCase() === hostname)
		: undefined;
	if (!source) return null;
	const fallback = enabled.find((mirror) => mirror.host !== source.host);
	if (!fallback) return null;
	return replaceHostname(url, fallback.host);
}

function toMediaProxyFallbackUrl(url: string): string | null {
	if (!url.startsWith('http://') && !url.startsWith('https://')) return null;
	try {
		const parsed = new URL(url);
		const matched = configuredMirrors.some(
			(mirror) => mirror.host && mirror.host.toLowerCase() === parsed.hostname.toLowerCase()
		);
		if (!matched) return null;
		const key = parsed.pathname.replace(/^\/+/, '');
		if (!key) return null;
		return `${MEDIA_PROXY_PREFIX}${key}`;
	} catch {
		return null;
	}
}

/**
 * Builds an ordered, deduplicated fallback chain for a media URL:
 * active CDN mirror -> secondary CDN mirror -> original /api/media/ proxy (if applicable).
 */
export function getMediaUrlCandidates(
	url: string | null | undefined,
	preference?: MirrorPreference,
	options?: { allowProxyFallback?: boolean }
): string[] {
	if (!url) return [];
	const candidates: string[] = [];
	const pushUnique = (value: string | null | undefined) => {
		if (value && !candidates.includes(value)) candidates.push(value);
	};

	const primary = resolveMediaUrl(url, preference);
	pushUnique(primary);

	const secondary = getFallbackMediaUrl(primary);
	pushUnique(secondary);

	// /api/media is the site-proxy path. When the admin disabled «Через сайт»,
	// CORS fetch() callers keep only CDN mirrors (a 302 to a CDN without CORS
	// fails fetch). HTML <img> elements follow 302 redirects without CORS, so
	// allowProxyFallback lets images fall back to /api/media (local/signed R2).
	if (mediaProxyEnabled || options?.allowProxyFallback) {
		if (url.startsWith(MEDIA_PROXY_PREFIX)) pushUnique(url);
		else pushUnique(toMediaProxyFallbackUrl(primary));
	}

	return candidates;
}

/**
 * Builds an ordered fallback chain for HTML `<img>` elements:
 * active CDN mirror -> secondary CDN mirror -> `/api/media/...` server fallback.
 */
export function getImageUrlCandidates(
	url: string | null | undefined,
	preference?: MirrorPreference
): string[] {
	return getMediaUrlCandidates(url, preference, { allowProxyFallback: true });
}
