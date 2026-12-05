/// <reference lib="webworker" />
import { registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';
import { RangeRequestsPlugin } from 'workbox-range-requests';
import { createLogger } from './lib/logger';
import {
	AUTH_PAGE_CACHE,
	PUBLIC_PAGE_CACHE,
	VIDEO_CACHE,
	isAuthPage,
	isNavigationCacheable
} from './lib/client/page-cache';

const log = createLogger('SW');

declare let self: ServiceWorkerGlobalScope;

// 1. Navigation must be handled by a plain fetch listener on WebKit. Workbox
// NavigationRoute can silently fall through to the network in standalone iOS.
const offlineDocument = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Страница не сохранена | Hedgehog X</title><style>body{font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#09090b;color:#fafafa;text-align:center;padding:1.5rem}a{color:#09090b;background:#fafafa;text-decoration:none;margin-top:1.5rem;padding:.75rem 1.25rem;border-radius:.75rem;font-weight:600}p{color:#a1a1aa;max-width:420px;line-height:1.6}</style></head><body><h2>Страница не сохранена</h2><p>Эта страница ещё не загружена для офлайна. Откройте настройки и сохраните данные PWA — после этого она будет доступна без сети.</p><a href="/settings">Открыть настройки</a></body></html>`;

self.addEventListener('fetch', (event) => {
	if (event.request.mode !== 'navigate') return;
	const url = new URL(event.request.url);
	if (url.origin !== self.location.origin || !isNavigationCacheable(url.pathname)) return;

	const cacheName = isAuthPage(url.pathname) ? AUTH_PAGE_CACHE : PUBLIC_PAGE_CACHE;
	event.respondWith(
		(async () => {
			const cache = await caches.open(cacheName);
			const cached = await cache.match(event.request, { ignoreSearch: true });
			if (cached?.ok) {
				// Return instantly offline and refresh the page in the background.
				event.waitUntil(
					fetch(event.request)
						.then((response) => (response.ok ? cache.put(event.request, response) : undefined))
						.catch(() => {})
				);
				return cached;
			}

			const controller = new AbortController();
			const timer = setTimeout(() => controller.abort(), 2500);
			try {
				const response = await fetch(event.request, {
					signal: controller.signal,
					redirect: 'follow'
				});
				// Let the browser follow server-side auth redirects. Returning a
				// followed 200 page here would keep the protected URL in the address
				// bar, and returning the offline shell would hide the redirect.
				if (response.type === 'opaqueredirect') return response;
				if (response.redirected && response.url) {
					return new Response(null, {
						status: 302,
						headers: { Location: response.url }
					});
				}
				if (response.ok) {
					await cache.put(event.request, response.clone());
					return response;
				}
			} catch (error) {
				log.warn('Navigation network request failed:', error);
			} finally {
				clearTimeout(timer);
			}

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
			new CacheableResponsePlugin({ statuses: [200] }),
			new ExpirationPlugin({ maxEntries: 300, maxAgeSeconds: 30 * 24 * 60 * 60 })
		]
	})
);

// 4. Home background videos: cache full opaque CDN responses on demand.
registerRoute(
	({ request, url }) =>
		request.method === 'GET' &&
		(request.destination === 'video' || /\.(?:mp4|webm)$/i.test(url.pathname)),
	new CacheFirst({
		cacheName: VIDEO_CACHE,
		plugins: [
			new CacheableResponsePlugin({ statuses: [0, 200] }),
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
		plugins: [
			new CacheableResponsePlugin({ statuses: [0, 200] }),
			new ExpirationPlugin({
				maxEntries: 200,
				maxAgeSeconds: 7 * 24 * 60 * 60
			})
		]
	})
);

// 4. Audio caching configuration with seekable Range requests
// Cross-origin no-cors audio streams yield opaque responses that RangeRequestsPlugin cannot slice;
// offline downloaded chapters are served from OPFS directly by htmlAudio.
const AUDIO_EXT_RE = /\.(?:mp3|m4a|ogg|opus|aac|wav)$/i;
registerRoute(
	({ request, url }) => {
		if (request.method !== 'GET') return false;
		const isAudio = request.destination === 'audio' || AUDIO_EXT_RE.test(url.pathname);
		if (!isAudio) return false;
		return url.origin === self.location.origin || request.mode === 'cors';
	},
	new CacheFirst({
		cacheName: 'audio-cache',
		plugins: [
			new CacheableResponsePlugin({ statuses: [200] }),
			new RangeRequestsPlugin(), // Critical for media seeking on iOS/Safari
			new ExpirationPlugin({ maxEntries: 40, maxAgeSeconds: 30 * 24 * 60 * 60 })
		]
	})
);

// 4. Instant activation and root page pre-warming
self.addEventListener('install', () => {
	self.skipWaiting();
});
self.addEventListener('activate', (event) => {
	event.waitUntil(self.clients.claim());
});
