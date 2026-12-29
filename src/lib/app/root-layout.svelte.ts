import { page } from '$app/state';
import { themeState, setTheme } from '$lib/features/theme';
import { beforeNavigate, onNavigate, afterNavigate, goto, invalidateAll } from '$app/navigation';
import { browser } from '$app/environment';
import { onMount, onDestroy, untrack, type Component } from 'svelte';
import { pwaInfo } from 'virtual:pwa-info';
import { audioStore } from '$lib/features/audio-player';
import { useSession } from '$lib/features/client';
import { syncService } from '$lib/features/services';
import { syncEngine } from '$lib/features/services';
import { createLogger } from '$lib/shared/lib/logger';
import { env } from '$env/dynamic/public';
import { configureMediaProxy, configureMirrors } from '$lib/shared/lib/utils';
import { resolveUmamiHosts } from '$lib/shared/lib/utils';
import { subscribePwaStandalone } from '$lib/shared/lib/device';
import { reportUnavailableMedia } from '$lib/shared/lib/media-error-reporter';
import { BROADCAST_CHECK_INTERVAL_MS, broadcastWasDeleted } from '$lib/entities/broadcast';
import { startPresenceHeartbeat, type PresenceHeartbeatHandle } from '$lib/features/client';
import {
	AUTH_PAGE_CACHE,
	cachePage,
	cachePageData,
	markPageAppReady
} from '$lib/shared/lib/page-cache';
import { offlinePages } from '$lib/features/offline-pages/offline-pages.svelte';
import { forceOffline } from '$lib/features/client';
import { initReduceMotion } from '$lib/shared/settings';
import { runLegacyBrowserCleanup } from '$lib/app/legacy-cleanup';
import { syncStatus } from '$lib/features/services';
import { authRedirectHref, isProtectedRoute } from '$lib/shared/lib/protected-routes';
import {
	backfillUiCookies,
	configureUiCookieDomain,
	configureUiCookiePrefix
} from '$lib/shared/lib/ui-cookies';
import type { LayoutPageData } from '$lib/server/layout-page';

/**
 * Root layout controller: bootstrap, navigation, offline warming, presence,
 * sync, service-worker updates and global UI effects extracted from
 * src/routes/+layout.svelte (FSD-03). Runes/lifecycle run in the component
 * init context when createRootLayout() is called from the layout script.
 */
export function createRootLayout(getData: () => LayoutPageData) {
	const data = $derived(getData());

	// Overlays are not part of the first screen: load them after hydration so
	// their chunks stay off the critical path (same pattern as GlobalPlayer).
	let ValueChangeOverlay = $state<Component<{ supervisedValues: (string | number)[] }> | null>(
		null
	);
	let GuestDataAdoptionModal = $state<Component | null>(null);

	const log = createLogger('SW');

	let updateReady = $state(false);
	let isUpdating = $state(false);
	let updateFallbackTimer: ReturnType<typeof setTimeout> | null = null;
	let GlobalPlayer = $state<Component | null>(null);
	let playerImportStarted = false;
	let presenceHeartbeat: PresenceHeartbeatHandle | null = null;

	$effect(() => {
		if (playerImportStarted) return;
		if (!audioStore.currentTrack && audioStore.queue.length === 0) return;
		playerImportStarted = true;
		void import('$lib/widgets/audio-player/ui/GlobalPlayer.svelte').then((module) => {
			GlobalPlayer = module.default;
		});
	});

	$effect(() => {
		if (!browser) return;
		document.documentElement.classList.toggle('audio-queue-reserved', audioStore.queue.length > 0);
	});

	async function applyUpdate() {
		if (isUpdating) return;
		isUpdating = true;
		const reloadNow = () => {
			if (updateFallbackTimer) {
				clearTimeout(updateFallbackTimer);
				updateFallbackTimer = null;
			}
			window.location.reload();
		};
		// Ensure the UI never stays stuck if controllerchange does not fire
		// (e.g. another tab already activated the waiting worker).
		updateFallbackTimer = setTimeout(reloadNow, 5000);
		try {
			const registration = await navigator.serviceWorker?.getRegistration();
			if (!registration?.waiting) {
				reloadNow();
				return;
			}
			registration.waiting.postMessage({ type: 'SKIP_WAITING' });
		} catch {
			reloadNow();
		}
	}
	function dismissUpdate(): void {
		updateReady = false;
		dismissedWaitingWorker = swRegistration?.waiting ?? null;
	}

	const defaultOg = $derived(
		!page.url.pathname.startsWith('/admin') &&
			!page.url.pathname.startsWith('/books/') &&
			!page.url.pathname.startsWith('/broadcasts/') &&
			!page.url.pathname.startsWith('/bookmarks/')
	);
	const isAdminRoute = $derived(page.url.pathname.startsWith('/admin'));
	const defaultOgImage = $derived(`${page.url.origin}/logo.webp`);

	if (browser) {
		configureMirrors(untrack(() => data.mirrors ?? []));
		configureMediaProxy(untrack(() => Boolean(data.mediaProxyEnabled)));
		configureUiCookiePrefix(untrack(() => data.uiCookiePrefix ?? null));
		configureUiCookieDomain(untrack(() => data.uiCookieDomain ?? null));
		const initialTheme = untrack(() => data.initialTheme);
		if (initialTheme && initialTheme !== themeState.mode) {
			setTheme(initialTheme, { sync: false });
		}
		backfillUiCookies();
		audioStore.reapplyMirrorUrls();
	}

	$effect(() => {
		configureMirrors(data.mirrors ?? []);
		configureMediaProxy(Boolean(data.mediaProxyEnabled));
		configureUiCookiePrefix(data.uiCookiePrefix ?? null);
		configureUiCookieDomain(data.uiCookieDomain ?? null);
		untrack(() => audioStore.reapplyMirrorUrls());
	});

	// Mouse wheels scroll horizontal rails without Shift. Vertical page scroll is
	// preserved at the edges, and horizontal trackpad gestures are untouched.
	$effect(() => {
		if (!browser) return;
		const onWheel = (event: WheelEvent) => {
			if (event.defaultPrevented || event.ctrlKey || event.shiftKey) return;
			if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
			const target = event.target as Element | null;
			const scroller = target?.closest<HTMLElement>(
				'.overflow-x-auto, .overflow-x-scroll, .overflow-auto, [data-horizontal-wheel]'
			);
			if (!scroller || scroller.scrollWidth <= scroller.clientWidth + 1) return;
			const isExplicitHorizontal =
				scroller.classList.contains('overflow-x-auto') ||
				scroller.classList.contains('overflow-x-scroll') ||
				scroller.hasAttribute('data-horizontal-wheel');
			if (!isExplicitHorizontal && scroller.scrollHeight > scroller.clientHeight + 1) return;
			const max = scroller.scrollWidth - scroller.clientWidth;
			if (
				(event.deltaY < 0 && scroller.scrollLeft <= 0) ||
				(event.deltaY > 0 && scroller.scrollLeft >= max)
			)
				return;
			event.preventDefault();
			scroller.scrollLeft += event.deltaY;
		};
		document.addEventListener('wheel', onWheel, { passive: false });
		return () => document.removeEventListener('wheel', onWheel);
	});

	const umamiWebsiteId = env.PUBLIC_UMAMI_WEBSITE_ID || import.meta.env.PUBLIC_UMAMI_WEBSITE_ID;
	const umamiPrimaryHost = env.PUBLIC_UMAMI_HOST || import.meta.env.PUBLIC_UMAMI_HOST;
	const umamiRuHost = env.PUBLIC_UMAMI_HOST_RU || import.meta.env.PUBLIC_UMAMI_HOST_RU;
	let umamiInjected = false;

	function loadUmamiScript(): void {
		if (!browser || umamiInjected || !umamiWebsiteId) return;
		if (!navigator.onLine || forceOffline.enabled) return;
		if (document.querySelector('script[data-hedgehog-umami]')) {
			umamiInjected = true;
			return;
		}
		const { primary, fallback } = resolveUmamiHosts({
			primaryHost: umamiPrimaryHost,
			ruHost: umamiRuHost,
			hostname: window.location.hostname
		});
		umamiInjected = true;

		const inject = (host: string, allowFallback: boolean) => {
			const script = document.createElement('script');
			script.defer = true;
			script.async = true;
			script.src = `${host}/script.js`;
			script.dataset.websiteId = umamiWebsiteId;
			script.dataset.hedgehogUmami = host;
			if (allowFallback && fallback) {
				script.addEventListener(
					'error',
					() => {
						if (!navigator.onLine || forceOffline.enabled) {
							umamiInjected = false;
							return;
						}
						script.remove();
						inject(fallback, false);
					},
					{ once: true }
				);
			}
			document.head.appendChild(script);
		};

		inject(primary, true);
	}

	let systemPrefersDark = $state(true);
	const themeColor = $derived(
		themeState.mode === 'dark' || (themeState.mode === 'system' && systemPrefersDark)
			? '#09090b'
			: '#f4f1ea'
	);
	const displayVolume = $derived(`${Math.round(audioStore.volume * 100)}%`);
	const displayRate = $derived(`${Math.round(audioStore.playbackRate * 100)}%`);
	let isOnline = $state(browser ? navigator.onLine : true);
	let serverReachable = $state(browser ? navigator.onLine && !forceOffline.enabled : true);
	let isPwaStandalone = $state(false);
	// Warm the whole offline cache only in the installed app, unless an admin
	// opted every visitor in from /admin/site?tab=settings.
	const offlineWarmAllowed = $derived(isPwaStandalone || Boolean(data.offlineWarmAll));
	let isNavigating = $state(false);
	let protectedAuthOpen = $state(false);
	let protectedAuthRedirect = $state<string | null>(null);
	// A session that turns null because the user just signed out is a deliberate
	// leave, not a guest direct-entry that should be sent to /auth.
	let hasSeenSessionUser = false;
	let lastPrefetchedUserId: string | null | undefined = undefined;
	// Chunks fetched before the SW controlled the page are not in app-assets.
	const hadControllerWhenLoaded =
		browser && 'serviceWorker' in navigator && Boolean(navigator.serviceWorker.controller);

	let probeInFlight: Promise<void> | null = null;
	let prevForceOffline: boolean | null = null;

	// SvelteKit's client router waits for server data. Offline, that looks like
	// a frozen page: cancel the SPA transition and let the service worker serve
	// the cached HTML (or the explicit offline fallback) instead.
	async function probeServer(): Promise<void> {
		if (!browser) return;
		if (forceOffline.enabled) {
			serverReachable = false;
			return;
		}
		if (typeof navigator !== 'undefined' && !navigator.onLine) {
			serverReachable = false;
			return;
		}
		if (probeInFlight) return probeInFlight;
		const run = (async () => {
			const controller = new AbortController();
			const timer = setTimeout(() => controller.abort(), 3000);
			try {
				const response = await fetch(`/health?probe=${Date.now()}`, {
					cache: 'no-store',
					signal: controller.signal
				});
				serverReachable = response.ok;
			} catch {
				serverReachable = false;
			} finally {
				clearTimeout(timer);
			}
		})().finally(() => {
			if (probeInFlight === run) probeInFlight = null;
		});
		probeInFlight = run;
		return run;
	}

	beforeNavigate((navigation) => {
		const to = navigation.to;
		if (!browser || !to) return;
		if (protectedAuthOpen) closeProtectedAuth();
		if (navigation.from && !session.user && isProtectedRoute(to.url.pathname)) {
			navigation.cancel();
			isNavigating = false;
			protectedAuthRedirect = to.url.pathname + to.url.search + to.url.hash;
			protectedAuthOpen = true;
			return;
		}
		isNavigating = true;
	});

	$effect(() => {
		if (!browser || !protectedAuthOpen || !session.user) return;
		const target = protectedAuthRedirect;
		protectedAuthOpen = false;
		protectedAuthRedirect = null;
		// A full document navigation bypasses any preloaded guest redirect and
		// ensures the server sees the fresh session cookie before the guard runs.
		if (target) window.location.assign(target);
	});

	$effect(() => {
		const user = session.user;
		if (user) {
			hasSeenSessionUser = true;
			return;
		}
		if (!browser || session.isPending || isNavigating || hasSeenSessionUser) return;
		const pathname = page.url.pathname;
		if (!isProtectedRoute(pathname)) return;
		// The profile page has a guest placeholder load; its direct visit thus
		// falls back to the same shared guarded list here after hydration.
		const from = pathname + page.url.search + page.url.hash;
		// authRedirectHref always builds the internal /auth target from the shared helper.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(authRedirectHref(from), { replaceState: true });
	});

	function closeProtectedAuth(): void {
		protectedAuthOpen = false;
		protectedAuthRedirect = null;
	}

	onMount(() => {
		forceOffline.init();
		syncEngine.init({
			onReconnect: () => {
				const userId = session.user?.id;
				if (!userId) return;
				void syncService.syncUserData(fetch, { expectedUserId: userId }).then((result) => {
					if (result.status === 'synced' || result.status === 'not_modified') {
						window.dispatchEvent(new Event('hedgehog:user-data-synced'));
					}
				});
			}
		});
		syncStatus.init();
		initReduceMotion();
		void import('$lib/shared/ui/overlay').then((module) => {
			ValueChangeOverlay = module.ValueChangeOverlay;
		});
		void import('$lib/features/auth/ui/GuestDataAdoptionModal.svelte').then((module) => {
			GuestDataAdoptionModal = module.default;
		});
	});

	onMount(() => {
		const stopStandalone = subscribePwaStandalone((standalone) => {
			isPwaStandalone = standalone;
		});
		const darkScheme = window.matchMedia('(prefers-color-scheme: dark)');
		const syncDarkScheme = () => {
			systemPrefersDark = darkScheme.matches;
		};
		syncDarkScheme();
		darkScheme.addEventListener('change', syncDarkScheme);
		return () => {
			stopStandalone();
			darkScheme.removeEventListener('change', syncDarkScheme);
		};
	});

	onMount(() => {
		const syncOnlineState = () => {
			isOnline = navigator.onLine;
			if (!navigator.onLine) {
				serverReachable = false;
			} else {
				void probeServer();
			}
		};
		syncOnlineState();
		const probeTimer = setInterval(() => {
			if (document.visibilityState === 'visible') void probeServer();
		}, 30_000);
		const onVisibility = () => {
			if (document.visibilityState === 'visible') void probeServer();
		};
		document.addEventListener('visibilitychange', onVisibility);
		window.addEventListener('online', syncOnlineState);
		window.addEventListener('offline', syncOnlineState);
		return () => {
			clearInterval(probeTimer);
			document.removeEventListener('visibilitychange', onVisibility);
			window.removeEventListener('online', syncOnlineState);
			window.removeEventListener('offline', syncOnlineState);
		};
	});

	// Prevent SvelteKit hover preloading (__data.json) while offline so hovering
	// links on cached pages does not trigger failing network requests.
	$effect(() => {
		if (!browser) return;
		document.body.dataset.sveltekitPreloadData =
			isOnline && serverReachable && !forceOffline.enabled ? 'hover' : 'off';
	});

	$effect(() => {
		if (!browser) return;
		if (isOnline && !forceOffline.enabled) loadUmamiScript();
	});

	// Never show Chromium/Safari broken-image glyphs. The blurhash or the
	// component background remains visible; images retry after reconnect.
	$effect(() => {
		if (!browser) return;
		const onImageError = (event: Event) => {
			const image = event.target;
			if (!(image instanceof HTMLImageElement)) return;
			if (image.hasAttribute('data-managed-fallback')) return;
			const failedUrl = image.currentSrc || image.getAttribute('src') || image.src;
			if (!image.dataset.failedSrc) image.dataset.failedSrc = failedUrl;
			image.style.visibility = 'hidden';
			image.setAttribute('aria-hidden', 'true');
			reportUnavailableMedia({
				kind: 'image',
				originalUrl: image.getAttribute('src') || failedUrl,
				attemptedUrls: failedUrl ? [failedUrl] : undefined,
				reason: 'Ошибка загрузки изображения на странице'
			});
		};
		const onImageLoad = (event: Event) => {
			const image = event.target;
			if (!(image instanceof HTMLImageElement) || !image.dataset.failedSrc) return;
			delete image.dataset.failedSrc;
			image.style.visibility = '';
			image.removeAttribute('aria-hidden');
		};
		const retryImages = () => {
			document.querySelectorAll<HTMLImageElement>('img[data-failed-src]').forEach((image) => {
				const src = image.dataset.failedSrc;
				if (!src) return;
				delete image.dataset.failedSrc;
				image.style.visibility = '';
				image.removeAttribute('aria-hidden');
				image.src = src;
			});
		};
		document.addEventListener('error', onImageError, true);
		document.addEventListener('load', onImageLoad, true);
		window.addEventListener('online', retryImages);
		return () => {
			document.removeEventListener('error', onImageError, true);
			document.removeEventListener('load', onImageLoad, true);
			window.removeEventListener('online', retryImages);
		};
	});

	// Light haptic feedback where the platform supports it (Android/Chromium).
	// iOS Safari has no vibration API; the visual press state remains.
	$effect(() => {
		if (!browser || typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
		const onPointerDown = (event: PointerEvent) => {
			const target = event.target as Element | null;
			const control = target?.closest(
				'button, a, [role="button"], input[type="checkbox"], input[type="radio"], summary'
			);
			if (!control || control.getAttribute('aria-disabled') === 'true') return;
			try {
				navigator.vibrate(8);
			} catch {
				// Haptics are best-effort.
			}
		};
		document.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });
		return () => document.removeEventListener('pointerdown', onPointerDown, { capture: true });
	});

	const session = useSession(() => data.ssrUser);
	let authCacheUserId: string | null = untrack(() => data.ssrUser?.id ?? null);

	$effect(() => {
		const userId = session.user?.id ?? null;
		if (!browser || !userId) {
			authCacheUserId = null;
			return;
		}
		if (authCacheUserId === userId) return;
		authCacheUserId = userId;
		// Never wipe offline auth-page cache or force a network invalidateAll()
		// while offline: a failed __data.json request causes SvelteKit to fall back
		// to a full document reload, looping endlessly on cached offline pages.
		if (!navigator.onLine || forceOffline.enabled) return;
		// A guest Premium page may have been cached before OAuth. Drop auth-page
		// HTML on login so the next navigation renders the authenticated version.
		if (typeof caches !== 'undefined') {
			void caches.delete(AUTH_PAGE_CACHE).catch(() => {});
		}
		// If an old service worker served a cached guest page, refresh the load
		// data only when SSR did not already render this user's authenticated state.
		if (untrack(() => data.ssrUser?.id ?? null) !== userId) {
			void invalidateAll();
		}
	});

	let lastSyncedUserId: string | null = null;

	const activeBroadcastTrackId = $derived(
		audioStore.currentTrack?.broadcastId ? String(audioStore.currentTrack.broadcastId) : null
	);
	const activeBroadcastIsLive = $derived(audioStore.currentTrack?.broadcastLive === true);

	$effect(() => {
		if (!browser) return;
		const broadcastId = activeBroadcastTrackId;
		if (!broadcastId) return;

		let cancelled = false;
		const checkStillExists = async () => {
			if (cancelled || !navigator.onLine || forceOffline.enabled) return;
			const deleted = await broadcastWasDeleted(broadcastId);
			if (!cancelled && deleted) await audioStore.removeBroadcast(broadcastId);
		};
		void checkStillExists();
		const timer = setInterval(() => void checkStillExists(), BROADCAST_CHECK_INTERVAL_MS);
		return () => {
			cancelled = true;
			clearInterval(timer);
		};
	});

	$effect(() => {
		if (!browser) return;
		const broadcastId = activeBroadcastTrackId;
		const isLive = activeBroadcastIsLive;
		if (!broadcastId || !isLive || !audioStore.isPlaying) return;
		let stopped = false;
		let timer: ReturnType<typeof setInterval> | null = null;
		const stop = () => {
			stopped = true;
			if (timer) {
				clearInterval(timer);
				timer = null;
			}
		};
		const sendHeartbeat = async () => {
			if (stopped || !navigator.onLine || forceOffline.enabled) return;
			try {
				const res = await fetch(`/api/broadcasts/${broadcastId}/heartbeat`, { method: 'POST' });
				if (stopped) return;
				if (res.status === 409 || res.status === 404) {
					stop();
					if (audioStore.currentTrack?.broadcastId === broadcastId) {
						audioStore.currentTrack = {
							...audioStore.currentTrack,
							broadcastLive: false
						};
					}
				}
			} catch {
				// Ignore transient network errors
			}
		};
		void sendHeartbeat();
		timer = setInterval(() => void sendHeartbeat(), 10_000);
		return () => {
			stop();
			// The page itself keeps presence while it is open. If playback is paused
			// elsewhere, remove the listener immediately instead of waiting 30s.
			if (page.url.pathname === `/broadcasts/${broadcastId}`) return;
			void fetch(`/api/broadcasts/${broadcastId}/leave`, {
				method: 'POST',
				keepalive: true
			}).catch(() => {});
		};
	});

	// Page/player presence for the admin online card. Heartbeats run while the tab
	// is visible or audio is playing; idle hidden tabs expire by the server TTL.
	$effect(() => {
		if (!browser) return;
		const heartbeat = startPresenceHeartbeat({
			getTrack: () => audioStore.currentTrack,
			getIsPlaying: () => audioStore.isPlaying,
			isBlocked: () => forceOffline.enabled
		});
		presenceHeartbeat = heartbeat;
		return () => {
			heartbeat.stop();
			if (presenceHeartbeat === heartbeat) presenceHeartbeat = null;
		};
	});

	$effect(() => {
		if (!browser) return;
		// A new chapter/track or pause/play sends the full state right away instead
		// of waiting for the next heartbeat tick.
		void audioStore.currentTrack;
		void audioStore.isPlaying;
		untrack(() => presenceHeartbeat?.notify());
	});

	// Load server-side personal data as soon as a user signs in, regardless of
	// whether the destination is a book page. Without this, /bookmarks and /
	// show stale empty Dexie until the user opens a book.
	$effect(() => {
		if (!browser) return;

		const userId = session.user?.id ?? null;
		if (!userId) {
			lastSyncedUserId = null;
			return;
		}
		if (!isOnline || forceOffline.enabled) return;
		if (lastSyncedUserId === userId) return;

		lastSyncedUserId = userId;
		void syncService.syncUserData(fetch, { expectedUserId: userId }).then((result) => {
			if (result.status === 'synced') {
				window.dispatchEvent(new Event('hedgehog:user-data-synced'));
			}
		});
	});

	// Warm the offline page cache for public pages immediately and for
	// authenticated sections after login. This is also retried on reconnect.
	// Only the installed PWA keeps the whole site offline; in a regular tab the
	// warm-up is available on demand from /admin/site?tab=settings.
	$effect(() => {
		const forced = forceOffline.enabled;
		if (forced) {
			serverReachable = false;
		} else if (prevForceOffline === true && browser && navigator.onLine) {
			// Initial mount already probes inside onMount; only re-probe when
			// leaving forced-offline mode.
			void probeServer();
		}
		prevForceOffline = forced;
	});

	$effect(() => {
		if (!browser || !offlineWarmAllowed || forceOffline.enabled || !navigator.onLine) return;
		// Respect Data Saver and metered connections: warming pages and cover
		// images is useful, but not at the cost of the user's traffic.
		const connection = (navigator as Navigator & { connection?: { saveData?: boolean } })
			.connection;
		if (connection?.saveData) return;
		const userId = data.userId ?? null;
		if (lastPrefetchedUserId === userId) return;
		// Warm the offline cache after the first screen has settled: covers and
		// page HTML otherwise compete with hero/LCP requests on a cold load.
		let timer: ReturnType<typeof setTimeout> | undefined;
		const start = () => {
			if (timer === undefined) return;
			timer = undefined;
			// Never let the warm-up compete with the document still loading: its
			// manifest pulls every cover of the catalog, which used to land inside
			// the first-screen window and inflate the request count.
			if (document.readyState !== 'complete') {
				timer = setTimeout(start, 1000);
				return;
			}
			lastPrefetchedUserId = userId;
			offlinePages.start(
				Boolean(userId),
				data.userRole === 'admin' || data.userRole === 'author',
				userId
			);
		};
		timer = setTimeout(start, 3000);
		return () => {
			if (timer !== undefined) clearTimeout(timer);
			timer = undefined;
		};
	});

	// Pull remote changes while the app is foreground. This keeps likes and
	// progress in sync across devices without a server-driven stats stream.
	$effect(() => {
		if (!browser) return;
		const refresh = async () => {
			const userId = session.user?.id;
			if (!syncEngine.isNetworkAvailable() || !userId) return;
			const result = await syncService.syncUserData(fetch, { expectedUserId: userId });
			if (result.status === 'synced' || result.status === 'not_modified') {
				window.dispatchEvent(new Event('hedgehog:user-data-synced'));
			}
		};
		const onFocus = () => void refresh();
		const onVisibility = () => {
			if (document.visibilityState === 'visible') void refresh();
		};
		window.addEventListener('focus', onFocus);
		document.addEventListener('visibilitychange', onVisibility);
		// Background sync is a safety net, not a heartbeat. Skip hidden tabs so
		// every open page no longer rewrites all Dexie tables each minute.
		const timer = window.setInterval(() => {
			if (document.visibilityState === 'visible') void refresh();
		}, 120_000);
		return () => {
			window.removeEventListener('focus', onFocus);
			document.removeEventListener('visibilitychange', onVisibility);
			window.clearInterval(timer);
		};
	});

	// Warm the offline cache on reconnect; user sync runs through syncEngine.init.
	$effect(() => {
		if (!browser) return;

		const onOnline = () => {
			isOnline = true;
			lastPrefetchedUserId = undefined;
			if (forceOffline.enabled) {
				serverReachable = false;
				return;
			}
			if (offlineWarmAllowed) {
				offlinePages.start(
					Boolean(session.user?.id),
					(session.user as { role?: string } | undefined)?.role === 'admin' ||
						(session.user as { role?: string } | undefined)?.role === 'author',
					session.user?.id ?? null
				);
			}
		};
		window.addEventListener('online', onOnline);
		return () => window.removeEventListener('online', onOnline);
	});

	onNavigate((navigation) => {
		isNavigating = true;
		const fromPath = navigation.from?.url.pathname;
		const toPath = navigation.to?.url.pathname;
		const pathChanged = fromPath !== toPath;
		const reduceMotion = document.documentElement.dataset.reduceMotion === 'true';
		const cleanup = () => {
			delete document.documentElement.dataset.pageTransition;
		};

		if (!pathChanged || reduceMotion || !document.startViewTransition) {
			cleanup();
			void navigation.complete.finally(() => (isNavigating = false));
			return;
		}
		document.documentElement.dataset.pageTransition = '1';

		return new Promise<void>((resolve) => {
			const transition = document.startViewTransition(async () => {
				// Let SvelteKit perform the DOM update; awaiting complete inside the
				// view-transition callback deadlocks and aborts the transition.
				resolve();
				await navigation.complete;
			});
			void transition.finished.catch(() => {}).finally(cleanup);
			void transition.ready.catch(() => {});
			void transition.updateCallbackDone.catch(() => {});
		}).finally(() => {
			isNavigating = false;
		});
	});

	afterNavigate(async ({ from, to }) => {
		isNavigating = false;
		if (!to || typeof navigator === 'undefined') return;
		if (!forceOffline.enabled && navigator.onLine && (from || hadControllerWhenLoaded)) {
			void markPageAppReady(to.url.pathname);
		}
		if (offlineWarmAllowed && !forceOffline.enabled && navigator.onLine) {
			await cachePage(to.url.pathname, Boolean(session.user?.id));
		}
	});

	onMount(() => {
		if (hadControllerWhenLoaded && navigator.onLine && !forceOffline.enabled) {
			void markPageAppReady(page.url.pathname);
		}
		// Initial SSR load embeds server data in HTML without fetching __data.json.
		// Warm the entry page's __data.json (and root layout node) in the background
		// so Back navigation and offline SPA error fallback work without reloading.
		if (navigator.onLine && !forceOffline.enabled) {
			void cachePageData(page.url.pathname, Boolean(data.ssrUser?.id ?? session.user?.id));
		}
		document.documentElement.dataset.pageMounted = '1';
		const timer = window.setTimeout(() => {
			delete document.documentElement.dataset.pageMounted;
		}, 320);
		return () => window.clearTimeout(timer);
	});

	let swRegistered = false;
	let swControllerListenerAttached = false;
	let swUpdateCleanup: (() => void) | null = null;
	let swRegistration: ServiceWorkerRegistration | null = null;
	let dismissedWaitingWorker: ServiceWorker | null = null;
	let lastSwUpdateCheck = 0;

	function startServiceWorkerUpdateChecks(
		registration: ServiceWorkerRegistration,
		offerIfWaiting: () => void
	): void {
		if (swUpdateCleanup) return;
		let checking = false;
		const checkForUpdate = async (minInterval = 0) => {
			if (checking || !navigator.onLine || forceOffline.enabled) return;
			if (document.visibilityState !== 'visible') return;
			if (!navigator.serviceWorker.controller) return;
			if (minInterval && Date.now() - lastSwUpdateCheck < minInterval) return;
			lastSwUpdateCheck = Date.now();
			checking = true;
			try {
				await registration.update();
				offerIfWaiting();
			} catch {
				// Offline/network failure: the next visibility/interval check retries.
			} finally {
				checking = false;
			}
		};
		const onVisibility = () => {
			if (document.visibilityState === 'visible') void checkForUpdate(60_000);
		};
		const onFocus = () => void checkForUpdate(60_000);
		const onPageShow = () => void checkForUpdate(60_000);
		const initialTimer = window.setTimeout(() => void checkForUpdate(), 5_000);
		const intervalTimer = window.setInterval(() => void checkForUpdate(), 300_000);
		document.addEventListener('visibilitychange', onVisibility);
		window.addEventListener('focus', onFocus);
		window.addEventListener('online', onFocus);
		window.addEventListener('pageshow', onPageShow);
		swUpdateCleanup = () => {
			clearTimeout(initialTimer);
			clearInterval(intervalTimer);
			document.removeEventListener('visibilitychange', onVisibility);
			window.removeEventListener('focus', onFocus);
			window.removeEventListener('online', onFocus);
			window.removeEventListener('pageshow', onPageShow);
		};
	}

	async function registerServiceWorker(): Promise<void> {
		if (!browser || !pwaInfo || !('serviceWorker' in navigator)) return;
		if (!swControllerListenerAttached) {
			swControllerListenerAttached = true;
			navigator.serviceWorker.addEventListener('controllerchange', () => {
				if (updateReady || isUpdating) {
					if (updateFallbackTimer) {
						clearTimeout(updateFallbackTimer);
						updateFallbackTimer = null;
					}
					window.location.reload();
				}
			});
		}
		if (swRegistered || !navigator.onLine || forceOffline.enabled) return;
		swRegistered = true;
		try {
			// Reuse the existing registration (which may still point at the old build
			// query) instead of re-registering a new URL: a divergent scriptURL would
			// install another worker after every update and show the banner again.
			let registration = await navigator.serviceWorker.getRegistration();
			if (!registration) {
				registration = await navigator.serviceWorker.register('/service-worker.js', { scope: '/' });
			}
			swRegistration = registration;
			log.debug('Service Worker registered successfully:', registration);
			// Calling registration.update() while the first install is still
			// activating can make Chromium discard the registration. Browser
			// update checks on navigation are enough; registration itself is
			// what keeps push delivery available.

			// A new worker waits instead of taking over a live page. Offer the
			// update only when this is an update (a controller already exists).
			const offerIfWaiting = () => {
				const waiting = registration.waiting;
				if (waiting && waiting !== dismissedWaitingWorker && navigator.serviceWorker.controller) {
					updateReady = true;
				}
			};
			offerIfWaiting();
			const watchInstalling = (worker: ServiceWorker | null) => {
				worker?.addEventListener('statechange', () => {
					if (worker.state === 'installed') offerIfWaiting();
				});
			};
			watchInstalling(registration.installing);
			registration.addEventListener('updatefound', () => watchInstalling(registration.installing));
			// Installed PWAs otherwise wait for a navigation before browsing for
			// an update. Poll lightly and recheck on return from background so the
			// «Доступна новая версия» banner appears without a manual reload.
			startServiceWorkerUpdateChecks(registration, offerIfWaiting);
		} catch (error) {
			swRegistered = false;
			if (!navigator.onLine || forceOffline.enabled) {
				log.debug('Service Worker registration deferred while offline');
			} else {
				log.error('Service Worker registration error:', error);
			}
		}
	}

	$effect(() => {
		if (!browser) return;
		if (isOnline && !forceOffline.enabled && !swRegistered) {
			void registerServiceWorker();
		}
	});

	onMount(async () => {
		await runLegacyBrowserCleanup().catch(() => {});
		await registerServiceWorker();
	});

	onDestroy(() => {
		swUpdateCleanup?.();
		swUpdateCleanup = null;
	});

	return {
		get themeColor() {
			return themeColor;
		},
		get defaultOg() {
			return defaultOg;
		},
		get defaultOgImage() {
			return defaultOgImage;
		},
		get isAdminRoute() {
			return isAdminRoute;
		},
		get isNavigating() {
			return isNavigating;
		},
		get offlineWarmAllowed() {
			return offlineWarmAllowed;
		},
		get displayVolume() {
			return displayVolume;
		},
		get displayRate() {
			return displayRate;
		},
		get GlobalPlayer() {
			return GlobalPlayer;
		},
		get updateReady() {
			return updateReady;
		},
		get isUpdating() {
			return isUpdating;
		},
		get GuestDataAdoptionModal() {
			return GuestDataAdoptionModal;
		},
		get ValueChangeOverlay() {
			return ValueChangeOverlay;
		},
		get protectedAuthOpen() {
			return protectedAuthOpen;
		},
		get protectedAuthRedirect() {
			return protectedAuthRedirect;
		},
		closeProtectedAuth,
		applyUpdate,
		dismissUpdate
	};
}
