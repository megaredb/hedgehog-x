export const PUBLIC_PAGE_CACHE = 'pages-cache';
export const AUTH_PAGE_CACHE = 'pages-auth-cache';
export const VIDEO_CACHE = 'video-cache-v2';
const APP_ASSET_CACHE = 'app-assets';

const AUTH_PAGE_PATHS: readonly RegExp[] = [
	/^\/bookmarks(?:\/|$)/,
	/^\/history(?:\/|$)/,
	/^\/downloads(?:\/|$)/,
	/^\/profile(?:\/|$)/,
	/^\/settings(?:\/|$)/,
	/^\/subscription(?:\/|$)/,
	/^\/donors(?:\/|$)/,
	/^\/broadcasts(?:\/|$)/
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

export function isNavigationCacheable(pathname: string): boolean {
	return !NAVIGATION_DENYLIST.some((pattern) => pattern.test(pathname));
}

export function pageCacheName(pathname: string): string {
	return isAuthPage(pathname) ? AUTH_PAGE_CACHE : PUBLIC_PAGE_CACHE;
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

async function putPage(cacheName: string, pathname: string): Promise<void> {
	const cache = await caches.open(cacheName);
	const response = await fetch(pathname, {
		credentials: 'same-origin',
		headers: { accept: 'text/html' }
	});
	if (response.ok && (response.headers.get('content-type') ?? '').includes('text/html')) {
		const html = await response.clone().text();
		await cache.put(pathname, response);
		await cacheAppAssets(html);
	}
}

export async function cachePage(pathname: string, authenticated: boolean): Promise<void> {
	if (typeof caches === 'undefined' || !isNavigationCacheable(pathname)) return;
	if (isAuthPage(pathname) && !authenticated) return;
	try {
		await putPage(pageCacheName(pathname), pathname);
	} catch {
		// Background caching must never break navigation.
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
