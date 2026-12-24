/// <reference lib="webworker" />
import type { WorkboxPlugin } from 'workbox-core';
import { registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';
import { createLogger } from '$lib/shared/lib/logger';
import { APP_NAME } from '$lib/shared/constants';
import {
	AUTH_PAGE_CACHE,
	PUBLIC_PAGE_CACHE,
	VIDEO_CACHE,
	ROOT_LAYOUT_DATA_KEY,
	OFFLINE_DATA_ERROR_MESSAGE,
	isAuthPage,
	isNavigationCacheable,
	isPageAppReady,
	clearAppReady,
	canServePageFromCache,
	pageCacheName,
	dataPathForPage,
	pagePathnameFromDataPath,
	hasUserSearchParams,
	mergeSvelteKitDataPayload,
	patchSvelteKitDataWithRootNode,
	buildRootOnlyDataPayload
} from '$lib/shared/lib/page-cache';

const log = createLogger('SW');

const FORCE_OFFLINE_CACHE = 'offline-meta';
const FORCE_OFFLINE_KEY = '/__force-offline';
let forceOffline = false;
let forceOfflineLoaded = false;
let forceOfflinePromise: Promise<boolean> | null = null;

async function loadForceOffline(): Promise<boolean> {
	if (forceOfflineLoaded) return forceOffline;
	if (!forceOfflinePromise) {
		forceOfflinePromise = (async () => {
			try {
				const cache = await caches.open(FORCE_OFFLINE_CACHE);
				const response = await cache.match(FORCE_OFFLINE_KEY);
				forceOffline = response ? (await response.json()) === true : false;
			} catch {
				forceOffline = false;
			}
			forceOfflineLoaded = true;
			return forceOffline;
		})();
	}
	return forceOfflinePromise;
}

void loadForceOffline();

async function setForceOffline(value: boolean): Promise<void> {
	forceOffline = value;
	forceOfflineLoaded = true;
	forceOfflinePromise = Promise.resolve(value);
	try {
		const cache = await caches.open(FORCE_OFFLINE_CACHE);
		await cache.put(FORCE_OFFLINE_KEY, new Response(JSON.stringify(value)));
	} catch {
		// Cache Storage can be unavailable.
	}
}

async function offlineResponse(request: Request): Promise<Response> {
	try {
		const cached = await caches.match(request);
		if (cached) return cached;
	} catch {
		// Fall through to the synthetic offline response.
	}
	return new Response(JSON.stringify({ error: 'offline', message: 'Включён офлайн-режим' }), {
		status: 503,
		headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
	});
}

declare let self: ServiceWorkerGlobalScope;

// 1. Navigation must be handled by a plain fetch listener on WebKit. Workbox
// NavigationRoute can silently fall through to the network in standalone iOS.
const offlineDocument = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Страница не сохранена | ${APP_NAME}</title><style>body{font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#09090b;color:#fafafa;text-align:center;padding:1.5rem}a{color:#09090b;background:#fafafa;text-decoration:none;margin-top:1.5rem;padding:.75rem 1.25rem;border-radius:.75rem;font-weight:600}p{color:#a1a1aa;max-width:420px;line-height:1.6}</style></head><body><h2>Страница не сохранена</h2><p>Эта страница ещё не загружена для офлайна. Откройте настройки и сохраните данные PWA — после этого она будет доступна без сети.</p><a id="offline-settings-link" href="/settings">Открыть настройки</a><script>(function(){var link=document.getElementById('offline-settings-link');link.addEventListener('click',function(event){event.preventDefault();(async function(){try{localStorage.setItem('hedgehog:force-offline','0');}catch(e){}try{var cache=await caches.open('offline-meta');await cache.put('/__force-offline',new Response('false'));}catch(e){}try{if(navigator.serviceWorker.controller)navigator.serviceWorker.controller.postMessage({type:'SET_FORCE_OFFLINE',value:false});}catch(e){}await new Promise(function(resolve){setTimeout(resolve,100);});location.href='/settings';})();});})();</script></body></html>`;

async function purgeOpaqueMediaResponses(): Promise<void> {
	await Promise.all(
		['image-cache', 'video-cache-v2', 'audio-cache'].map(async (cacheName) => {
			try {
				const cache = await caches.open(cacheName);
				const requests = await cache.keys();
				await Promise.all(
					requests.map(async (request) => {
						const response = await cache.match(request);
						// Opaque CDN responses hide Content-Length and Chrome charges ~7 MB
						// of quota per entry. Media warm-up now goes through the media proxy.
						if (response?.type === 'opaque') await cache.delete(request);
					})
				);
			} catch {
				// Cache Storage can be unavailable in private mode.
			}
		})
	);
}

// Forced offline mode plugin for Workbox routes: cached assets stay readable
// and cache misses abort without touching the network.
const forceOfflinePlugin: WorkboxPlugin = {
	requestWillFetch: async ({ request }) => {
		if (await loadForceOffline()) {
			throw new Error('force-offline');
		}
		return request;
	},
	handlerDidError: async ({ request }) => {
		if (await loadForceOffline()) {
			return offlineResponse(request);
		}
		return undefined;
	}
};

const passThroughOrForceOffline = async ({ request }: { request: Request }) => {
	if (await loadForceOffline()) {
		return offlineResponse(request);
	}
	return fetch(request);
};

async function readCachedRootNode(): Promise<Record<string, unknown> | null> {
	try {
		const authCache = await caches.open(AUTH_PAGE_CACHE);
		const cached = await authCache.match(ROOT_LAYOUT_DATA_KEY);
		if (!cached?.ok) return null;
		const parsed: unknown = await cached.json();
		return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}

async function writeCachedRootNode(rootNode: Record<string, unknown>): Promise<void> {
	try {
		const authCache = await caches.open(AUTH_PAGE_CACHE);
		await authCache.put(
			ROOT_LAYOUT_DATA_KEY,
			new Response(JSON.stringify(rootNode), {
				status: 200,
				headers: { 'Content-Type': 'application/json; charset=utf-8' }
			})
		);
	} catch {
		// Cache Storage can be unavailable.
	}
}

function offlineDataErrorResponse(): Response {
	return new Response(JSON.stringify({ message: OFFLINE_DATA_ERROR_MESSAGE, offline: true }), {
		status: 503,
		headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
	});
}

// 1b. SvelteKit client-side navigation fetches `/<path>/__data.json`.
// Cache it network-first (2.5s timeout -> cache) alongside cached HTML pages
// so SPA transitions keep working offline without full document reloads or
// interrupting audio playback.
self.addEventListener('fetch', (event) => {
	if (event.request.method !== 'GET' || event.request.mode === 'navigate') return;
	const url = new URL(event.request.url);
	if (url.origin !== self.location.origin) return;
	const pagePathname = pagePathnameFromDataPath(url.pathname);
	if (!pagePathname) return;

	const invalidated = url.searchParams.get('x-sveltekit-invalidated');
	const isRootOnlyRequest = invalidated === '1';

	event.respondWith(
		(async () => {
			const forced = await loadForceOffline();
			const skipNetwork = forced || self.navigator?.onLine === false;

			if (!isNavigationCacheable(pagePathname)) {
				if (!skipNetwork) {
					try {
						return await fetch(event.request);
					} catch {
						// Fall through to offline SPA error handling below.
					}
				}
				if (isRootOnlyRequest) {
					const rootNode = await readCachedRootNode();
					if (rootNode) {
						return new Response(buildRootOnlyDataPayload(rootNode), {
							status: 200,
							headers: { 'Content-Type': 'application/json; charset=utf-8' }
						});
					}
				}
				return offlineDataErrorResponse();
			}

			const cacheName = pageCacheName(pagePathname);
			const cache = await caches.open(cacheName);
			const cacheKey = new Request(url.origin + dataPathForPage(pagePathname));

			const fetchFromNetwork = async (): Promise<Response | null> => {
				const controller = new AbortController();
				const timer = setTimeout(() => controller.abort(), 2500);
				try {
					const response = await fetch(event.request, {
						signal: controller.signal,
						redirect: 'follow'
					});
					if (response.ok) {
						const contentType = response.headers.get('content-type') ?? '';
						if (contentType.includes('application/json')) {
							const incomingText = await response.clone().text();
							const existing = await cache.match(cacheKey);
							const existingText = existing ? await existing.text() : null;
							const merged = mergeSvelteKitDataPayload(existingText, incomingText);
							if (merged) {
								if (!hasUserSearchParams(url)) {
									await cache.put(
										cacheKey,
										new Response(merged.merged, {
											status: 200,
											headers: { 'Content-Type': 'application/json; charset=utf-8' }
										})
									);
								}
								if (merged.rootNode) {
									await writeCachedRootNode(merged.rootNode);
								}
							}
						}
						return response;
					}
					if (response.status >= 502 && response.status <= 504) {
						return null;
					}
					return response;
				} catch (error) {
					log.warn('Data navigation network request failed:', error);
				} finally {
					clearTimeout(timer);
				}
				return null;
			};

			const fresh = skipNetwork ? null : await fetchFromNetwork();
			if (fresh) return fresh;

			if (isRootOnlyRequest) {
				const rootNode = await readCachedRootNode();
				if (rootNode) {
					return new Response(buildRootOnlyDataPayload(rootNode), {
						status: 200,
						headers: { 'Content-Type': 'application/json; charset=utf-8' }
					});
				}
				return offlineDataErrorResponse();
			}

			const cached = await cache.match(cacheKey);
			if (cached?.ok && canServePageFromCache(pagePathname, await isPageAppReady(pagePathname))) {
				const cachedText = await cached.text();
				const needsRootNode = invalidated === null || invalidated.startsWith('1');
				const rootNode = needsRootNode ? await readCachedRootNode() : null;
				const body = patchSvelteKitDataWithRootNode(cachedText, rootNode, needsRootNode);
				return new Response(body, {
					status: 200,
					headers: { 'Content-Type': 'application/json; charset=utf-8' }
				});
			}

			return offlineDataErrorResponse();
		})()
	);
});

self.addEventListener('fetch', (event) => {
	if (event.request.mode !== 'navigate') return;
	const url = new URL(event.request.url);
	if (url.origin !== self.location.origin) return;
	if (!isNavigationCacheable(url.pathname)) {
		if (forceOfflineLoaded && !forceOffline) return;
		event.respondWith(
			(async () => {
				if (await loadForceOffline()) {
					return new Response(offlineDocument, {
						headers: { 'Content-Type': 'text/html; charset=utf-8' },
						status: 503
					});
				}
				return fetch(event.request);
			})()
		);
		return;
	}

	const isAuthNavigation = isAuthPage(url.pathname);
	const cacheName = isAuthNavigation ? AUTH_PAGE_CACHE : PUBLIC_PAGE_CACHE;
	const cacheKey = new Request(url.origin + url.pathname);
	event.respondWith(
		(async () => {
			const forced = await loadForceOffline();
			const cache = await caches.open(cacheName);

			const fetchFromNetwork = async (): Promise<Response | null> => {
				const controller = new AbortController();
				const timer = setTimeout(() => controller.abort(), 2500);
				try {
					const response = await fetch(event.request, {
						signal: controller.signal,
						redirect: 'follow'
					});
					if (response.type === 'opaqueredirect') return response;
					if (response.redirected && response.url) {
						return new Response(null, {
							status: 302,
							headers: { Location: response.url }
						});
					}
					if (response.ok) {
						const contentType = response.headers.get('content-type') ?? '';
						if (contentType.includes('text/html') && !url.search) {
							await cache.put(cacheKey, response.clone());
						}
						return response;
					}
					// Gateway/upstream failures fall back to offline cache or offline shell.
					if (response.status >= 502 && response.status <= 504) {
						return null;
					}
					// Pass real application errors (e.g. 404/403/500) directly to the user.
					return response;
				} catch (error) {
					log.warn('Navigation network request failed:', error);
				} finally {
					clearTimeout(timer);
				}
				return null;
			};

			// Auth and public pages are network-first: stale HTML never masks fresh
			// releases or auth changes, while cached documents remain available
			// offline or on 2.5s timeout / gateway failures.
			// Never serve cached HTML whose SvelteKit chunks are not known to be
			// cached: hydration would fail and the client would reload in a loop.
			// The service worker writes every HTML navigation to pages-cache, so
			// a cached document may still reference missing lazy chunks. In forced
			// offline mode this used to be treated as safe — hydration failed and
			// SvelteKit reloaded the same document in a loop. Keep the app-ready
			// guard in every mode. /settings is the escape hatch and is marked
			// ready synchronously before forced mode is enabled.
			const canUseCachedDocument = async (pathname: string) =>
				canServePageFromCache(pathname, await isPageAppReady(pathname));

			const fresh = forced ? null : await fetchFromNetwork();
			if (fresh) return fresh;

			const cached =
				(await cache.match(cacheKey)) ?? (await cache.match(event.request, { ignoreSearch: true }));
			if (cached?.ok && (await canUseCachedDocument(url.pathname))) return cached;

			return new Response(offlineDocument, {
				headers: { 'Content-Type': 'text/html; charset=utf-8' },
				status: 200
			});
		})()
	);
});

// 2. No install-time precache: iOS can spend tens of seconds fetching it and
// leave the worker inactive. Pages/assets are warmed by the client and runtime routes.
// Keep the injection point for vite-plugin-pwa; deliberately do not precache it.
void self.__WB_MANIFEST;

// Navigation is handled by the plain fetch listener above.

// 3. SvelteKit route/chunk assets are cached on demand. They are deliberately
// not precached: iOS can time out a large install and leave the PWA unusable.
registerRoute(
	({ request, url }) => request.method === 'GET' && url.pathname.startsWith('/_app/immutable/'),
	new CacheFirst({
		cacheName: 'app-assets',
		plugins: [
			forceOfflinePlugin,
			new CacheableResponsePlugin({ statuses: [200] }),
			new ExpirationPlugin({ maxEntries: 300, maxAgeSeconds: 30 * 24 * 60 * 60 })
		]
	})
);

// 4. Home background videos: cache full opaque CDN responses on demand.
registerRoute(
	({ request, url }) =>
		request.method === 'GET' &&
		(request.destination === 'video' || /\.(?:mp4|webm)$/i.test(url.pathname)) &&
		// Warm-up requests use ?proxy=1 and are cached explicitly under the
		// page-facing URL; Workbox must not create a second cache entry for them.
		url.searchParams.get('proxy') !== '1',
	new CacheFirst({
		cacheName: VIDEO_CACHE,
		matchOptions: { ignoreVary: true },
		plugins: [
			forceOfflinePlugin,
			new CacheableResponsePlugin({ statuses: [200] }),
			new ExpirationPlugin({ maxEntries: 4, maxAgeSeconds: 30 * 24 * 60 * 60 })
		]
	})
);

// 5. Image caching: covers/illustrations survive client-side navigation and
// browser HTTP-cache eviction. Opaque cross-origin CDN responses have status 0.
registerRoute(
	({ request }) => request.method === 'GET' && request.destination === 'image',
	new CacheFirst({
		cacheName: 'image-cache',
		matchOptions: { ignoreVary: true },
		plugins: [
			forceOfflinePlugin,
			new CacheableResponsePlugin({ statuses: [200] }),
			new ExpirationPlugin({
				maxEntries: 200,
				maxAgeSeconds: 7 * 24 * 60 * 60
			})
		]
	})
);

// Online audio streaming deliberately bypasses the Service Worker so Chromium
// and Safari use native HTTP Range requests with instant seek/abort. Offline
// chapters are stored in OPFS (and legacy audio-cache) and opened as blob: URLs
// directly by htmlAudio; when forceOffline is enabled, passThroughOrForceOffline
// below handles any cached fallback.

for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'] as const) {
	registerRoute(
		({ request, url }) => {
			if (request.mode === 'navigate') return false;
			// Never proxy admin/upload requests through the Service Worker: streaming
			// large multipart bodies through a SW can stall uploads in Chromium/Safari.
			if (
				url.origin === self.location.origin &&
				(url.pathname.startsWith('/api/admin/') || url.pathname.startsWith('/admin/'))
			) {
				return false;
			}
			return !forceOfflineLoaded || forceOffline;
		},
		passThroughOrForceOffline,
		method
	);
}

// Web Push: the server sends a small JSON payload. Be defensive: an older
// browser or a custom push can deliver plain text instead. Notification
// actions always stay on this origin.
interface PushNotificationPayload {
	title?: unknown;
	body?: unknown;
	url?: unknown;
	tag?: unknown;
	silent?: unknown;
	icon?: unknown;
	badge?: unknown;
	notificationId?: unknown;
}

function pushNotificationTarget(rawUrl: unknown): URL {
	try {
		const target = new URL(
			typeof rawUrl === 'string' ? rawUrl : '/notifications',
			self.location.origin
		);
		return target.origin === self.location.origin
			? target
			: new URL('/notifications', self.location.origin);
	} catch {
		return new URL('/notifications', self.location.origin);
	}
}

self.addEventListener('push', (event) => {
	event.waitUntil(
		(async () => {
			let payload: PushNotificationPayload = {};
			try {
				if (event.data) {
					const parsed: unknown = event.data.json();
					if (parsed && typeof parsed === 'object') payload = parsed as PushNotificationPayload;
				}
			} catch {
				payload = { body: event.data?.text?.() ?? '' };
			}
			const title =
				typeof payload.title === 'string' && payload.title.trim() ? payload.title : 'HEDGEHOG.INC';
			const body = typeof payload.body === 'string' ? payload.body : '';
			const tag = typeof payload.tag === 'string' ? payload.tag : undefined;
			const silent = payload.silent === true;
			const url = pushNotificationTarget(payload.url).href;
			const notificationId =
				typeof payload.notificationId === 'string' && payload.notificationId.trim()
					? payload.notificationId
					: null;
			const icon = new URL(
				typeof payload.icon === 'string' ? payload.icon : '/pwa-192x192.png',
				self.location.origin
			).href;
			const badge = new URL(
				typeof payload.badge === 'string' ? payload.badge : '/pwa-192x192.png',
				self.location.origin
			).href;
			await self.registration.showNotification(title, {
				body,
				icon,
				badge,
				tag,
				silent,
				data: { url, notificationId }
			});
			// Wake open pages: the badge and the notifications list update without a
			// manual reload, even when the tab/PWA was in the background.
			try {
				const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
				for (const client of clients) client.postMessage({ type: 'HEDGEHOG_PUSH' });
			} catch {
				// Best-effort only; the counter also refreshes on visibility/polling.
			}
		})()
	);
});

self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const data = event.notification.data as { url?: unknown; notificationId?: unknown } | null;
	const target = pushNotificationTarget(data?.url);
	event.waitUntil(
		(async () => {
			let unreadCount: number | undefined;
			if (typeof data?.notificationId === 'string' && data.notificationId.trim()) {
				try {
					const response = await fetch('/api/notifications/read', {
						method: 'POST',
						credentials: 'same-origin',
						headers: { 'content-type': 'application/json' },
						body: JSON.stringify({ ids: [data.notificationId] })
					});
					if (response.ok) {
						const payload = (await response.json()) as { unreadCount?: unknown };
						if (typeof payload.unreadCount === 'number') unreadCount = payload.unreadCount;
					}
				} catch {
					// Offline: the app refreshes the counter again on visibility.
				}
			}
			const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
			for (const client of windows) {
				client.postMessage({ type: 'HEDGEHOG_NOTIFICATIONS_READ', unreadCount });
			}
			for (const client of windows) {
				if (client.url.startsWith(self.location.origin) && 'focus' in client) {
					await client.focus();
					await client.navigate(target.href).catch(() => {});
					return;
				}
			}
			await self.clients.openWindow(target.href);
		})()
	);
});

// 4. Instant activation and root page pre-warming
// Do not take over an open page silently: the client asks the waiting worker
// to activate only after the user confirms the update.
self.addEventListener('install', () => {
	// no-op: activation is triggered by SKIP_WAITING from the page
});

self.addEventListener('message', (event) => {
	if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
	if (event.data && event.data.type === 'SET_FORCE_OFFLINE') {
		event.waitUntil(
			setForceOffline(event.data.value === true).then(() => event.ports?.[0]?.postMessage(true))
		);
	}
});
self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			// A new build changes chunk URLs, so old readiness markers and cached HTML
			// pages are unsafe across deploys.
			await Promise.all([
				clearAppReady(),
				caches.delete(PUBLIC_PAGE_CACHE),
				caches.delete(AUTH_PAGE_CACHE),
				loadForceOffline()
			]);
			const keep = new Set([
				'pages-cache',
				'pages-auth-cache',
				'app-assets',
				'image-cache',
				'video-cache-v2',
				'audio-cache',
				'offline-meta'
			]);
			const keys = await caches.keys();
			await Promise.all(keys.filter((key) => !keep.has(key)).map((key) => caches.delete(key)));
			await self.clients.claim();
			// Opaque media sweep can inspect hundreds of entries; run asynchronously
			// so SW activation and controllerchange do not stall the update button.
			void purgeOpaqueMediaResponses();
		})()
	);
});
