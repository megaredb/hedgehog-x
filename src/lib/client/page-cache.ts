export const PUBLIC_PAGE_CACHE = 'pages-cache';
export const AUTH_PAGE_CACHE = 'pages-auth-cache';
export const VIDEO_CACHE = 'video-cache-v2';
export const ROOT_LAYOUT_DATA_KEY = '/__offline-root-layout-node';
export const OFFLINE_DATA_ERROR_MESSAGE = 'Эта страница ещё не загружена для работы без сети.';
const APP_ASSET_CACHE = 'app-assets';
const OFFLINE_META_CACHE = 'offline-meta';
const APP_READY_KEY = '/__offline-app-ready';
const SVELTEKIT_DATA_SUFFIX = '/__data.json';
const SVELTEKIT_INTERNAL_PARAMS = new Set([
	'x-sveltekit-invalidated',
	'x-sveltekit-trailing-slash'
]);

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

export function normalizePagePathname(pathname: string): string {
	const pathOnly = pathname.split(/[?#]/)[0] || '/';
	if (pathOnly.length > 1 && pathOnly.endsWith('/')) {
		return pathOnly.slice(0, -1);
	}
	return pathOnly.startsWith('/') ? pathOnly : `/${pathOnly}`;
}

export function dataPathForPage(pathname: string): string {
	const normalized = normalizePagePathname(pathname);
	return normalized === '/' ? SVELTEKIT_DATA_SUFFIX : `${normalized}${SVELTEKIT_DATA_SUFFIX}`;
}

export function pagePathnameFromDataPath(dataPathname: string): string | null {
	if (dataPathname === SVELTEKIT_DATA_SUFFIX) return '/';
	if (!dataPathname.endsWith(SVELTEKIT_DATA_SUFFIX)) return null;
	const base = dataPathname.slice(0, -SVELTEKIT_DATA_SUFFIX.length);
	return base || '/';
}

export function hasUserSearchParams(url: URL): boolean {
	for (const key of url.searchParams.keys()) {
		if (!SVELTEKIT_INTERNAL_PARAMS.has(key)) return true;
	}
	return false;
}

interface SvelteKitDataNode {
	type?: string;
	[key: string]: unknown;
}

interface SvelteKitDataEnvelope {
	type?: string;
	nodes?: (SvelteKitDataNode | null)[];
	[key: string]: unknown;
}

function parseSingleLineDataEnvelope(text: string | null): SvelteKitDataEnvelope | null {
	if (!text) return null;
	const lines = text.split('\n').filter((line) => line.trim().length > 0);
	if (lines.length !== 1) return null;
	try {
		const parsed = JSON.parse(lines[0]) as SvelteKitDataEnvelope;
		if (parsed && parsed.type === 'data' && Array.isArray(parsed.nodes)) {
			return parsed;
		}
	} catch {
		// Malformed or non-JSON body.
	}
	return null;
}

/**
 * Merges a freshly fetched SvelteKit __data.json payload with a previously
 * cached one so nodes skipped via `x-sveltekit-invalidated=01` do not erase
 * previously cached layout/parent data. Returns null for redirects/errors so
 * they are never written to Cache Storage.
 */
export function mergeSvelteKitDataPayload(
	existingText: string | null,
	incomingText: string
): { merged: string; rootNode: SvelteKitDataNode | null } | null {
	const lines = incomingText.split('\n').filter((line) => line.trim().length > 0);
	if (lines.length === 0) return null;
	let firstLine: SvelteKitDataEnvelope;
	try {
		firstLine = JSON.parse(lines[0]) as SvelteKitDataEnvelope;
	} catch {
		return null;
	}
	if (!firstLine || firstLine.type !== 'data' || !Array.isArray(firstLine.nodes)) {
		return null;
	}

	// Streamed multi-line payloads (unresolved server promises) are stored as-is
	// without JSON rewriting; still extract node[0] if present.
	if (lines.length > 1) {
		const root = firstLine.nodes[0];
		return {
			merged: incomingText,
			rootNode: root && root.type === 'data' ? root : null
		};
	}

	const existing = parseSingleLineDataEnvelope(existingText);
	const incomingNodes = firstLine.nodes;
	const existingNodes = existing?.nodes ?? [];
	const maxLen = Math.max(incomingNodes.length, existingNodes.length);
	const mergedNodes: (SvelteKitDataNode | null)[] = [];

	for (let i = 0; i < maxLen; i += 1) {
		const inc = incomingNodes[i] ?? null;
		const ext = existingNodes[i] ?? null;
		if (inc && inc.type !== 'skip') {
			mergedNodes.push(inc);
		} else if (ext && ext.type !== 'skip') {
			mergedNodes.push(ext);
		} else {
			mergedNodes.push(inc ?? ext ?? null);
		}
	}

	const root = mergedNodes[0];
	return {
		merged: JSON.stringify({ ...firstLine, nodes: mergedNodes }),
		rootNode: root && root.type === 'data' ? root : null
	};
}

export function patchSvelteKitDataWithRootNode(
	cachedText: string,
	rootNode: SvelteKitDataNode | null,
	needsRootNode: boolean
): string {
	if (!needsRootNode || !rootNode) return cachedText;
	const parsed = parseSingleLineDataEnvelope(cachedText);
	if (!parsed || !parsed.nodes || parsed.nodes.length === 0) return cachedText;
	const currentRoot = parsed.nodes[0];
	if (currentRoot && currentRoot.type === 'data') return cachedText;
	const nextNodes = [...parsed.nodes];
	nextNodes[0] = rootNode;
	return JSON.stringify({ ...parsed, nodes: nextNodes });
}

export function buildRootOnlyDataPayload(rootNode: SvelteKitDataNode): string {
	return JSON.stringify({ type: 'data', nodes: [rootNode] });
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
export function canServePageFromCache(_pathname: string, appReady: boolean): boolean {
	return appReady;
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

async function cacheAppAssets(html: string, isCancelled?: () => boolean): Promise<void> {
	const assetCache = await caches.open(APP_ASSET_CACHE);
	const urls = new Set<string>();
	for (const match of html.matchAll(/["'](\/_app\/immutable\/[^"']+)["']/g)) {
		if (match[1]) urls.add(match[1]);
	}
	for (const url of urls) {
		try {
			if (isCancelled?.()) return;
			if (await assetCache.match(url)) continue;
			const response = await fetch(url, { credentials: 'same-origin' });
			if (isCancelled?.()) return;
			if (response.ok) await assetCache.put(url, response);
		} catch {
			// An asset can disappear between builds; the next page cache pass retries.
		}
	}
}

async function putPageData(
	cacheName: string,
	pathname: string,
	isCancelled?: () => boolean
): Promise<boolean> {
	const normalizedPath = normalizePagePathname(pathname);
	const dataPath = dataPathForPage(normalizedPath);
	const response = await fetch(dataPath, {
		credentials: 'same-origin',
		headers: { accept: 'application/json' }
	});
	if (isCancelled?.()) return false;
	if (response.redirected || !response.ok) return false;
	if (!(response.headers.get('content-type') ?? '').includes('application/json')) return false;
	const incomingText = await response.text();
	if (isCancelled?.()) return false;
	const cache = await caches.open(cacheName);
	const existing = await cache.match(dataPath);
	const existingText = existing ? await existing.text() : null;
	if (isCancelled?.()) return false;
	const result = mergeSvelteKitDataPayload(existingText, incomingText);
	if (!result) return false;
	if (isCancelled?.()) return false;
	await cache.put(
		dataPath,
		new Response(result.merged, {
			status: 200,
			headers: { 'Content-Type': 'application/json; charset=utf-8' }
		})
	);
	if (result.rootNode) {
		if (isCancelled?.()) return false;
		const authCache = await caches.open(AUTH_PAGE_CACHE);
		if (isCancelled?.()) return false;
		await authCache.put(
			ROOT_LAYOUT_DATA_KEY,
			new Response(JSON.stringify(result.rootNode), {
				status: 200,
				headers: { 'Content-Type': 'application/json; charset=utf-8' }
			})
		);
	}
	return true;
}

async function putPage(
	cacheName: string,
	pathname: string,
	isCancelled?: () => boolean
): Promise<boolean> {
	const normalizedPath = normalizePagePathname(pathname);
	const cache = await caches.open(cacheName);
	const response = await fetch(normalizedPath, {
		credentials: 'same-origin',
		headers: { accept: 'text/html' }
	});
	if (isCancelled?.()) return false;
	if (response.redirected) return false;
	if (response.ok && (response.headers.get('content-type') ?? '').includes('text/html')) {
		const html = await response.clone().text();
		if (isCancelled?.()) return false;
		await cache.put(normalizedPath, response);
		if (isCancelled?.()) return true;
		await cacheAppAssets(html, isCancelled);
		if (isCancelled?.()) return true;
		await putPageData(cacheName, normalizedPath, isCancelled).catch(() => false);
		return true;
	}
	return false;
}

export async function cachePageData(
	pathname: string,
	authenticated: boolean,
	isCancelled?: () => boolean
): Promise<boolean> {
	const normalizedPath = normalizePagePathname(pathname);
	if (typeof caches === 'undefined' || !isNavigationCacheable(normalizedPath)) return false;
	if (isProtectedAuthPage(normalizedPath) && !authenticated) return false;
	try {
		return await putPageData(pageCacheName(normalizedPath), normalizedPath, isCancelled);
	} catch {
		return false;
	}
}

export async function cachePage(
	pathname: string,
	authenticated: boolean,
	isCancelled?: () => boolean
): Promise<boolean> {
	const normalizedPath = pathname.split('?')[0] || '/';
	if (typeof caches === 'undefined' || !isNavigationCacheable(normalizedPath)) return false;
	if (isProtectedAuthPage(normalizedPath) && !authenticated) return false;
	try {
		return await putPage(pageCacheName(normalizedPath), normalizedPath, isCancelled);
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
