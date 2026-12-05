<script lang="ts">
	import './layout.css';
	import AppNavigation from '$lib/components/header/AppNavigation.svelte';
	import { page } from '$app/state';
	import AppBreadcrumbs from '$lib/components/layout/AppBreadcrumbs.svelte';
	import GlobalPlayer from '$lib/components/audio/GlobalPlayer.svelte';
	import { ModeWatcher, mode } from 'mode-watcher';
	import { beforeNavigate, onNavigate, afterNavigate } from '$app/navigation';
	import { browser } from '$app/environment';
	import { onMount, untrack } from 'svelte';
	import { pwaInfo } from 'virtual:pwa-info';
	import { AudioProvider } from '$lib/components/ui/audio/provider';
	import { Tooltip } from 'bits-ui';
	import ValueChangeOverlay from '$lib/components/overlay/ValueChangeOverlay.svelte';
	import GuestDataAdoptionModal from '$lib/components/overlay/GuestDataAdoptionModal.svelte';
	import { audioStore } from '$lib/audio-store.svelte';
	import { useSession } from '$lib/client/session.svelte';
	import { syncService } from '$lib/client/services/syncService';
	import { createLogger } from '$lib/logger';
	import { env } from '$env/dynamic/public';
	import { configureMediaProxy, configureMirrors } from '$lib/utils/mirror';
	import { BROADCAST_CHECK_INTERVAL_MS, broadcastWasDeleted } from '$lib/client/broadcast-player';
	import { cachePage } from '$lib/client/page-cache';
	import { offlinePages } from '$lib/client/offline-pages.svelte';

	const log = createLogger('SW');

	let { data, children } = $props();
	const defaultOg = $derived(
		!page.url.pathname.startsWith('/admin') &&
			!page.url.pathname.startsWith('/books/') &&
			!page.url.pathname.startsWith('/broadcasts/')
	);
	const defaultOgImage = $derived(new URL('/logo.webp', page.url.origin).href);

	configureMirrors(untrack(() => data.mirrors ?? []));
	configureMediaProxy(untrack(() => Boolean(data.mediaProxyEnabled)));

	$effect(() => {
		configureMirrors(data.mirrors ?? []);
		configureMediaProxy(Boolean(data.mediaProxyEnabled));
	});

	const umamiWebsiteId = env.PUBLIC_UMAMI_WEBSITE_ID || import.meta.env.PUBLIC_UMAMI_WEBSITE_ID;
	const umamiHost =
		env.PUBLIC_UMAMI_HOST || import.meta.env.PUBLIC_UMAMI_HOST || 'https://cloud.umami.is';

	const themeColor = $derived(mode.current === 'dark' ? '#09090b' : '#ffffff');
	let displayVolume = $derived(`${Math.round(audioStore.volume * 100)}%`);
	let displayRate = $derived(`${Math.round(audioStore.playbackRate * 100)}%`);
	let isOnline = $state(true);
	let serverReachable = $state(true);
	let isPwaStandalone = $state(false);
	let showOfflineBanner = $state(true);
	let lastPrefetchedUserId: string | null | undefined = undefined;

	// SvelteKit's client router waits for server data. Offline, that looks like
	// a frozen page: cancel the SPA transition and let the service worker serve
	// the cached HTML (or the explicit offline fallback) instead.
	async function probeServer(): Promise<void> {
		if (!browser) return;
		if (typeof navigator !== 'undefined' && !navigator.onLine) {
			serverReachable = false;
			return;
		}
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), 3000);
		try {
			const response = await fetch(`/health?probe=${Date.now()}`, {
				cache: 'no-store',
				signal: controller.signal
			});
			serverReachable = response.ok;
			if (response.ok) showOfflineBanner = false;
		} catch {
			if (serverReachable) showOfflineBanner = true;
			serverReachable = false;
		} finally {
			clearTimeout(timer);
		}
	}

	beforeNavigate(({ to, cancel }) => {
		if (!browser || !to) return;
		if (isOnline && serverReachable) return;
		cancel();
		window.location.assign(to.url.href);
	});

	onMount(() => {
		const standalone = window.matchMedia('(display-mode: standalone)');
		const syncStandalone = () => {
			isPwaStandalone =
				standalone.matches ||
				(window.navigator as Navigator & { standalone?: boolean }).standalone === true;
		};
		syncStandalone();
		standalone.addEventListener('change', syncStandalone);
		return () => standalone.removeEventListener('change', syncStandalone);
	});

	onMount(() => {
		const syncOnlineState = () => {
			isOnline = navigator.onLine;
			if (!navigator.onLine) {
				serverReachable = false;
				showOfflineBanner = true;
			} else {
				void probeServer();
			}
		};
		syncOnlineState();
		const probeTimer = setInterval(() => void probeServer(), 15_000);
		window.addEventListener('online', syncOnlineState);
		window.addEventListener('offline', syncOnlineState);
		return () => {
			clearInterval(probeTimer);
			window.removeEventListener('online', syncOnlineState);
			window.removeEventListener('offline', syncOnlineState);
		};
	});

	// SvelteKit still routes clicks through its client router even when the
	// network is gone. Force a document navigation so the service worker can
	// serve the cached page instead of leaving the current screen frozen.
	$effect(() => {
		if (!browser) return;
		const onClick = (event: MouseEvent) => {
			if (
				event.defaultPrevented ||
				event.button !== 0 ||
				event.metaKey ||
				event.ctrlKey ||
				event.shiftKey ||
				event.altKey
			)
				return;
			if (typeof navigator === 'undefined' || (isOnline && serverReachable)) return;
			const target = event.target as Element | null;
			const anchor = target?.closest('a');
			if (!anchor) return;
			if (anchor.target && anchor.target !== '_self') return;
			if (anchor.hasAttribute('download')) return;
			const href = anchor.getAttribute('href');
			if (!href || href.startsWith('#')) return;
			const url = new URL(anchor.href, window.location.href);
			if (url.origin !== window.location.origin) return;
			event.preventDefault();
			event.stopPropagation();
			window.location.assign(url.href);
		};
		document.addEventListener('click', onClick, true);
		return () => document.removeEventListener('click', onClick, true);
	});

	const session = useSession();
	let lastSyncedUserId: string | null = null;

	$effect(() => {
		if (!browser) return;
		const broadcastId = audioStore.currentTrack?.broadcastId;
		if (!broadcastId) return;

		let cancelled = false;
		const checkStillExists = async () => {
			if (cancelled) return;
			const deleted = await broadcastWasDeleted(String(broadcastId));
			if (!cancelled && deleted) await audioStore.removeBroadcast(String(broadcastId));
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
		const broadcastId = audioStore.currentTrack?.broadcastId;
		const isLive = audioStore.currentTrack?.broadcastLive === true;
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
			if (stopped) return;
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
		if (lastSyncedUserId === userId) return;

		lastSyncedUserId = userId;
		void syncService.syncUserData();
	});

	// Warm the offline page cache for public pages immediately and for
	// authenticated sections after login. This is also retried on reconnect.
	$effect(() => {
		if (!browser || !navigator.onLine) return;
		const userId = session.user?.id ?? null;
		if (lastPrefetchedUserId === userId) return;
		lastPrefetchedUserId = userId;
		offlinePages.start(
			Boolean(userId),
			(session.user as { role?: string } | undefined)?.role === 'admin',
			userId
		);
	});

	// A reconnect must also refresh server data, not only flush local queues.
	$effect(() => {
		if (!browser) return;

		const onOnline = () => {
			isOnline = true;
			lastPrefetchedUserId = undefined;
			offlinePages.start(
				Boolean(session.user?.id),
				(session.user as { role?: string } | undefined)?.role === 'admin',
				session.user?.id ?? null
			);
			if (session.user?.id) void syncService.syncUserData();
		};
		window.addEventListener('online', onOnline);
		return () => window.removeEventListener('online', onOnline);
	});

	onNavigate((navigation) => {
		if (!document.startViewTransition) return;

		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});

	afterNavigate(async ({ to }) => {
		if (to && typeof navigator !== 'undefined' && navigator.onLine) {
			await cachePage(to.url.pathname, Boolean(session.user?.id));
		}
	});

	onMount(async () => {
		if (pwaInfo && 'serviceWorker' in navigator) {
			try {
				const swUrl = `/service-worker.js?v=${encodeURIComponent(__APP_BUILD_ID__)}`;
				const registration = await navigator.serviceWorker.register(swUrl, { scope: '/' });
				log.debug('Service Worker registered successfully:', registration);
				void registration.update();
			} catch (error) {
				log.error('Service Worker registration error:', error);
			}
		}
	});
</script>

<svelte:head>
	<link rel="icon" href="/pwa-64x64.png" type="image/png" />
	<meta name="theme-color" content={themeColor} />
	{#if defaultOg}
		<meta property="og:site_name" content="Hedgehog X" />
		<meta property="og:type" content="website" />
		<meta property="og:title" content="Hedgehog X — аудиокниги HEDGEHOG.INC" />
		<meta property="og:description" content="Слушайте аудиокниги HEDGEHOG.INC онлайн и офлайн." />
		<meta property="og:image" content={defaultOgImage} />
		<meta property="og:url" content={page.url.href} />
		<meta name="twitter:card" content="summary_large_image" />
		<meta name="twitter:title" content="Hedgehog X — аудиокниги HEDGEHOG.INC" />
		<meta name="twitter:description" content="Слушайте аудиокниги HEDGEHOG.INC онлайн и офлайн." />
		<meta name="twitter:image" content={defaultOgImage} />
	{/if}
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html pwaInfo ? pwaInfo.webManifest.linkTag : ''}
	{#if umamiWebsiteId}
		<script
			defer
			src="{umamiHost.replace(/\/+$/, '')}/script.js"
			data-website-id={umamiWebsiteId}
		></script>
	{/if}
</svelte:head>

<AudioProvider>
	{#if browser && (!isOnline || !serverReachable) && showOfflineBanner}
		<div
			class="pointer-events-none fixed inset-0 z-[120] flex items-center justify-center p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
		>
			<div
				class="pointer-events-auto relative w-full max-w-sm rounded-2xl border border-amber-500/40 bg-amber-950/95 p-5 text-sm text-amber-50 shadow-2xl"
				role="status"
			>
				<button
					type="button"
					class="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full text-lg text-amber-100/70 transition hover:bg-amber-500/20 hover:text-amber-50"
					onclick={() => (showOfflineBanner = false)}
					aria-label="Закрыть уведомление">×</button
				>
				<p class="pr-6 leading-relaxed">
					{isOnline
						? 'Нет доступа к серверу. Если включён VPN — выключите его и проверьте сеть.'
						: 'Нет подключения. Показаны сохранённые страницы.'}
				</p>
				<button
					type="button"
					class="mt-4 rounded-lg bg-amber-500/20 px-3 py-1.5 font-semibold transition hover:bg-amber-500/30"
					onclick={() => void probeServer()}>Проверить</button
				>
			</div>
		</div>
	{/if}
	{#if browser && isPwaStandalone && (offlinePages.state.status === 'running' || offlinePages.state.status === 'paused')}
		<div
			class="pointer-events-none fixed top-[calc(env(safe-area-inset-top)+4.5rem)] left-1/2 z-[110] w-[min(92vw,24rem)] -translate-x-1/2 rounded-xl border border-border/70 bg-background/95 px-4 py-3 shadow-lg backdrop-blur-md"
			role="status"
			aria-live="polite"
		>
			<div class="mb-2 flex items-center justify-between gap-3 text-xs">
				<span class="font-medium">Сохранение страниц PWA</span>
				<span class="font-mono text-muted-foreground">
					{offlinePages.state.completed}/{offlinePages.state.total}
				</span>
			</div>
			<div class="h-1.5 overflow-hidden rounded-full bg-muted">
				<div
					class="h-full rounded-full bg-primary transition-[width] duration-300"
					style="width: {offlinePages.state.total
						? (offlinePages.state.completed / offlinePages.state.total) * 100
						: 0}%"
				></div>
			</div>
			<div class="mt-1.5 truncate text-[11px] text-muted-foreground">
				{offlinePages.state.paused
					? 'Приостановлено — продолжить можно в настройках'
					: offlinePages.label}
			</div>
		</div>
	{/if}
	<Tooltip.Provider delayDuration={200}>
		<ModeWatcher defaultMode="dark" track={false} disableTransitions={false} />

		<div class="flex min-h-screen w-full flex-col lg:flex-row">
			<!-- Navigation (Desktop Collapsible Sidebar + Mobile Header) -->
			<div class="app-navigation-shell contents">
				<AppNavigation />
			</div>

			<!-- Main content area -->
			<div
				class="relative flex min-w-0 flex-1 flex-col bg-no-repeat"
				style="background-image: radial-gradient(circle 800px at 50% -300px, color-mix(in oklch, var(--color-secondary) 100%, transparent) 0%, transparent 100%);"
			>
				<div class="app-breadcrumbs contents">
					{#if !page.url.pathname.startsWith('/broadcasts/')}<AppBreadcrumbs />{/if}
				</div>
				<!-- Page Content -->
				<main class="page-content-transition flex-1">
					{@render children()}
				</main>
				<GlobalPlayer />
				<GuestDataAdoptionModal />
			</div>
		</div>
	</Tooltip.Provider>
</AudioProvider>

<ValueChangeOverlay supervisedValues={[displayVolume, displayRate]} />

<style>
	:global(body.broadcast-expanded) .app-navigation-shell,
	:global(body.broadcast-expanded) .app-breadcrumbs {
		display: none;
	}
</style>
