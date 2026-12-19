export const PUBLIC_PAGE_CACHE = 'pages-cache';
export const AUTH_PAGE_CACHE = 'pages-auth-cache';
export const VIDEO_CACHE = 'video-cache-v2';
const APP_ASSET_CACHE = 'app-assets';
const OFFLINE_META_CACHE = 'offline-meta';
const APP_READY_KEY = '/__offline-app-ready';

const PROTECTED_AUTH_PATHS: readonly RegExp[] = [
	/^\/bookmarks(?:\/|$)/,
	/^\/history(?:\/|$)/,
	/^\/profile(?:\/|$)/,
	/^\/broadcasts\/new(?:\/|$)/
];

const GUEST_ACCESSIBLE_AUTH_PATHS: readonly RegExp[] = [
	/^\/downloads(?:\/|$)/,
	/^\/settings(?:\/|$)/,
	/^\/subscription(?:\/|$)/,
	/^\/donors(?:\/|$)/,
	/^\/broadcasts(?:\/|$)/
];

const AUTH_PAGE_PATHS: readonly RegExp[] = [
	...PROTECTED_AUTH_PATHS,
	...GUEST_ACCESSIBLE_AUTH_PATHS
];

const NAVIGATION_DENYLIST: readonly RegExp[] = [
	// Admin HTML contains users, subscriptions and revenue: never put it in
	// Cache Storage, not even in the auth cache.
	/^\/admin(?:\/|$)/,
	/^\/api(?:\/|$)/,
	/^\/auth(?:\/|$)/,
	/^\/feedback(?:\/|$)/
];

const PUBLIC_PREFETCH_PATHS = ['/', '/books', '/community', '/support', '/about'];
const AUTH_PREFETCH_PATHS = [
	'/broadcasts',
	'/bookmarks',
	'/history',
	'/downloads',
	'/profile',
	'/settings',
	'/subscription',
	'/donors'
];

export function isAuthPage(pathname: string): boolean {
	return AUTH_PAGE_PATHS.some((pattern) => pattern.test(pathname));
}

export function isProtectedAuthPage(pathname: string): boolean {
	return PROTECTED_AUTH_PATHS.some((pattern) => pattern.test(pathname));
}

export function isNavigationCacheable(pathname: string): boolean {
	return !NAVIGATION_DENYLIST.some((pattern) => pattern.test(pathname));
}

export function pageCacheName(pathname: string): string {
	return isAuthPage(pathname) ? AUTH_PAGE_CACHE : PUBLIC_PAGE_CACHE;
}

async function readReadyPages(): Promise<Set<string>> {
	try {
		const cache = await caches.open(OFFLINE_META_CACHE);
		const response = await cache.match(APP_READY_KEY);
		if (!response) return new Set();
		const parsed: unknown = await response.json();
		return new Set(Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : []);
	} catch {
		return new Set();
	}
}

/**
 * A cached HTML document is only safe to serve offline after SvelteKit's lazy
 * route chunks are in Cache Storage. Otherwise hydration fails and the client
 * reloads the same page forever. Warm/after-navigation mark pages as ready.
 */
export async function markPageAppReady(pathname: string): Promise<void> {
	if (typeof caches === 'undefined' || !pathname.startsWith('/')) return;
	try {
		const ready = await readReadyPages();
		if (ready.has(pathname)) return;
		ready.add(pathname);
		const cache = await caches.open(OFFLINE_META_CACHE);
		await cache.put(
			APP_READY_KEY,
			new Response(JSON.stringify([...ready]), {
				headers: { 'Content-Type': 'application/json' }
			})
		);
	} catch {
		// Readiness metadata is best-effort.
	}
}

export async function isPageAppReady(pathname: string): Promise<boolean> {
	if (typeof caches === 'undefined') return false;
	return (await readReadyPages()).has(pathname);
}

/** A cached document is only safe to serve when its lazy route chunks are cached. */
export function canServePageFromCache(pathname: string, appReady: boolean): boolean {
	return pathname === '/settings' || appReady;
}

export async function clearAppReady(): Promise<void> {
	if (typeof caches === 'undefined') return;
	try {
		const cache = await caches.open(OFFLINE_META_CACHE);
		await cache.delete(APP_READY_KEY);
	} catch {
		// Best-effort cleanup.
	}
}

async function cacheAppAssets(html: string): Promise<void> {
	const assetCache = await caches.open(APP_ASSET_CACHE);
	const urls = new Set<string>();
	for (const match of html.matchAll(/["'](\/_app\/immutable\/[^"']+)["']/g)) {
		if (match[1]) urls.add(match[1]);
	}
	for (const url of urls) {
		try {
			if (await assetCache.match(url)) continue;
			const response = await fetch(url, { credentials: 'same-origin' });
			if (response.ok) await assetCache.put(url, response);
		} catch {
			// An asset can disappear between builds; the next page cache pass retries.
		}
	}
}

async function putPage(cacheName: string, pathname: string): Promise<boolean> {
	const normalizedPath = pathname.split('?')[0] || '/';
	const cache = await caches.open(cacheName);
	const response = await fetch(normalizedPath, {
		credentials: 'same-origin',
		headers: { accept: 'text/html' }
	});
	if (response.redirected) return false;
	if (response.ok && (response.headers.get('content-type') ?? '').includes('text/html')) {
		const html = await response.clone().text();
		await cache.put(normalizedPath, response);
		await cacheAppAssets(html);
		return true;
	}
	return false;
}

export async function cachePage(pathname: string, authenticated: boolean): Promise<boolean> {
	const normalizedPath = pathname.split('?')[0] || '/';
	if (typeof caches === 'undefined' || !isNavigationCacheable(normalizedPath)) return false;
	if (isProtectedAuthPage(normalizedPath) && !authenticated) return false;
	try {
		return await putPage(pageCacheName(normalizedPath), normalizedPath);
	} catch {
		// Background caching must never break navigation.
		return false;
	}
}

export function offlinePagePaths(authenticated: boolean): string[] {
	const paths = [...PUBLIC_PREFETCH_PATHS];
	if (authenticated) {
		paths.push(...AUTH_PREFETCH_PATHS);
	}
	return [...new Set(paths)];
}

export async function isPageCached(pathname: string): Promise<boolean> {
	if (typeof caches === 'undefined') return false;
	try {
		const cache = await caches.open(pageCacheName(pathname));
		return Boolean(await cache.match(pathname, { ignoreSearch: true }));
	} catch {
		return false;
	}
}

export async function prefetchOfflinePages(authenticated: boolean): Promise<void> {
	if (typeof caches === 'undefined') return;
	for (const pathname of offlinePagePaths(authenticated)) {
		try {
			await putPage(pageCacheName(pathname), pathname);
		} catch {
			// Keep prefetching the rest even if one page is unavailable.
		}
	}
}

export async function cacheVideoForOffline(url: string): Promise<void> {
	if (typeof caches === 'undefined' || !url) return;
	try {
		const cache = await caches.open(VIDEO_CACHE);
		if (await cache.match(url)) return;
		const response = await fetch(url, { mode: 'no-cors' });
		if (response.ok || response.type === 'opaque') {
			await cache.put(url, response);
		}
	} catch {
		// Video warmup is best-effort.
	}
}

export const PAGE_CACHE_DENYLIST: readonly RegExp[] = [
	...AUTH_PAGE_PATHS,
	/^\/admin(?:\/|$)/,
	/^\/auth(?:\/|$)/,
	/^\/feedback(?:\/|$)/,
	/^\/api(?:\/|$)/
];

export function isPageCacheDenied(pathname: string): boolean {
	return PAGE_CACHE_DENYLIST.some((pattern) => pattern.test(pathname));
}
