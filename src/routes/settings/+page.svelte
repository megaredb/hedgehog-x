<script lang="ts">
	import { pageTitle } from '$lib/constants/brand';
	import { onMount, onDestroy } from 'svelte';
	import { fade } from 'svelte/transition';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { audioStore } from '$lib/audio-store.svelte';
	import { db } from '$lib/client/db';
	import { useDexie } from '$lib/client/db/useLiveQuery.svelte';
	import {
		Card,
		CardHeader,
		CardTitle,
		CardDescription,
		CardContent
	} from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import UserAvatar from '$lib/components/common/UserAvatar.svelte';
	import { Badge } from '$lib/components/ui/badge';
	import { Progress } from '$lib/components/ui/progress';
	import { Switch } from '$lib/components/ui/switch';
	import { Separator } from '$lib/components/ui/separator';
	import ConfirmModal from '$lib/components/overlay/ConfirmModal.svelte';
	import NotificationSettings from '$lib/components/settings/NotificationSettings.svelte';
	import {
		SlidersHorizontal,
		Globe,
		HardDrive,
		ArrowUpDown,
		Bell,
		Check,
		CheckCircle2,
		Trash2,
		RefreshCw,
		Server,
		Wifi,
		WifiOff,
		Gauge,
		Layers,
		ChevronDown,
		ChevronLeft,
		UserRound,
		X
	} from '@lucide/svelte';
	import { syncStatus } from '$lib/client/services/syncStatus.svelte';
	import { formatRelativeTime } from '$lib/utils/time';
	import {
		SEEK_STEPS,
		PLAYBACK_RATES,
		formatPlaybackRate,
		fetchStorageEstimate,
		clearAppCache,
		performManualSync,
		getMirrorPreference,
		setMirrorPreference,
		getActiveMirrorHost,
		type MirrorPreference,
		type StorageEstimateInfo,
		type SeekStep,
		type PlaybackRate
	} from './settings-helpers';
	import { strings } from '$lib/constants/strings';
	import { getStoredReduceMotion, setStoredReduceMotion } from '$lib/settings/motion';
	import { enqueuePreferencesUpdate } from '$lib/client/services/preferencesSync';
	import { getPairedMirrorUrl, isRuHost } from '$lib/utils/mirror';
	import { pluralRu } from '$lib/utils/plural';
	import { offlinePages } from '$lib/client/offline-pages.svelte';
	import { resolveUserAvatarSrc } from '$lib/user-avatar';
	import { forceOffline } from '$lib/client/force-offline.svelte';
	import { markPageAppReady } from '$lib/client/page-cache';
	import type { SiteMirror } from '$lib/types/site';

	// ── State: Audio & Playback ──────────────────────────────────────────────
	let currentSeekStep = $state<SeekStep>(10);
	let currentPlaybackRate = $state<PlaybackRate>(1);
	let autoAdvance = $state(true);
	let reduceMotion = $state(false);
	let wakeLockEnabled = $state(false);
	let wakeLockSupported = $state(false);

	// ── State: Mirror & Network ──────────────────────────────────────────────
	let mirrorPref = $state<MirrorPreference>('auto');
	let isSwitchingMirror = $state(false);
	const pairedMirrorUrl = $derived(getPairedMirrorUrl(page.url.href));
	const currentHostIsRu = $derived(isRuHost(page.url.hostname));

	function handleMirrorKeydown(event: KeyboardEvent) {
		const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
		if (!keys.includes(event.key)) return;
		const group = (event.currentTarget as HTMLElement).parentElement;
		const radios = group ? [...group.querySelectorAll<HTMLButtonElement>('[role="radio"]')] : [];
		if (radios.length === 0) return;
		event.preventDefault();
		const current = radios.indexOf(event.currentTarget as HTMLButtonElement);
		const next =
			event.key === 'Home'
				? 0
				: event.key === 'End'
					? radios.length - 1
					: event.key === 'ArrowUp' || event.key === 'ArrowLeft'
						? (current - 1 + radios.length) % radios.length
						: (current + 1) % radios.length;
		radios[next]?.focus();
		radios[next]?.click();
	}
	const mirrorOptions = $derived([
		{
			value: 'auto',
			label: strings.settings.mirrorAutoLabel,
			description: strings.settings.mirrorAutoDesc
		},
		...((page.data.mirrors as SiteMirror[] | undefined) ?? [])
			.filter((mirror) => mirror.enabled)
			.map((mirror) => ({
				value: mirror.id,
				label: mirror.label,
				description: mirror.description || mirror.host
			}))
	]);
	let activeHost = $derived(getActiveMirrorHost(mirrorPref));

	// ── State: Storage & Cache ───────────────────────────────────────────────
	let storageInfo = $state<StorageEstimateInfo>({
		usage: 0,
		quota: 0,
		formattedUsage: strings.layout.bytesZeroMb,
		formattedQuota: strings.layout.bytesZeroMb,
		percentage: 0
	});
	let isClearModalOpen = $state(false);
	let isOfflineResumeModalOpen = $state(false);
	let pendingManualWarm = $state(false);
	let isPwaStandalone = $state(false);
	const offlineWarmAllowed = $derived(isPwaStandalone || Boolean(page.data.offlineWarmAll));
	let isClearing = $state(false);
	let queueExpanded = $state(false);
	let isClearQueueModalOpen = $state(false);

	// Live Dexie queries
	const downloadsCountQuery = useDexie(
		() => db.downloads.count(),
		() => 0
	);

	// ── State: Sync & Offline ────────────────────────────────────────────────
	let isOnline = $state(true);
	let isSyncing = $state(false);
	const isSignedIn = $derived(Boolean(page.data.userId));

	const settingsSections = [
		{
			id: 'audio',
			label: 'Аудио и плеер',
			description: 'Перемотка, скорость и поведение плеера',
			icon: SlidersHorizontal
		},
		{
			id: 'network',
			label: 'Сеть и зеркала',
			description: 'Домены, зеркала и активный хост',
			icon: Globe
		},
		{
			id: 'storage',
			label: 'Хранилище и офлайн',
			description: 'Кэш, загрузки и автономный режим',
			icon: HardDrive
		},
		{
			id: 'sync',
			label: 'Синхронизация',
			description: 'Очередь изменений и синхронизация',
			icon: ArrowUpDown
		},
		{
			id: 'notifications',
			label: 'Уведомления',
			description: 'Push-уведомления, тихая доставка и категории событий',
			icon: Bell
		}
	] as const;

	type SettingsSection = (typeof settingsSections)[number]['id'];

	function isSettingsSection(value: string | null | undefined): value is SettingsSection {
		return Boolean(value && settingsSections.some((section) => section.id === value));
	}

	const activeSection = $derived.by<SettingsSection>(() => {
		const query = page.url.searchParams.get('section');
		if (isSettingsSection(query)) return query;
		const hash = page.url.hash.replace(/^#/, '');
		if (isSettingsSection(hash)) return hash;
		if (hash === 'sync') return 'sync';
		return 'audio';
	});
	const activeSectionMeta = $derived(
		settingsSections.find((section) => section.id === activeSection) ?? settingsSections[0]
	);
	const settingsUser = $derived(page.data.ssrUser ?? null);
	const settingsUserName = $derived(settingsUser?.customName ?? settingsUser?.name ?? 'Гость');
	const settingsUserId = $derived(settingsUser?.id ?? null);
	const settingsUserAvatar = $derived(resolveUserAvatarSrc(settingsUser));

	function settingsSectionHref(section: SettingsSection): string {
		return section === 'audio'
			? resolve('/settings')
			: resolve('/settings') + '?section=' + section;
	}

	// ── Feedback toast ───────────────────────────────────────────────────────
	let toastMessage = $state<string | null>(null);
	let toastTimer: ReturnType<typeof setTimeout> | null = null;

	function formatOfflineEta(seconds: number): string {
		if (!seconds || seconds <= 0) return strings.layout.etaLessThanMinute;
		const minutes = Math.floor(seconds / 60);
		const rest = seconds % 60;
		return minutes > 0 ? strings.layout.etaMinutes(minutes, rest) : strings.layout.etaSeconds(rest);
	}

	function formatOfflineBytes(bytes: number): string {
		if (!bytes || bytes <= 0) return strings.layout.bytesZeroMb;
		if (bytes < 1024 * 1024) return strings.layout.bytesKb(Math.max(1, Math.round(bytes / 1024)));
		return strings.layout.bytesMb((bytes / 1024 / 1024).toFixed(1));
	}

	function showToast(msg: string) {
		toastMessage = msg;
		if (toastTimer) clearTimeout(toastTimer);
		toastTimer = setTimeout(() => {
			toastMessage = null;
		}, 3000);
	}

	// ── Handlers: Audio ──────────────────────────────────────────────────────
	function handleSeekStepSelect(step: SeekStep) {
		currentSeekStep = step;
		audioStore.setSeekStep(step);
		showToast(strings.settings.toastSeekStep(step));
	}

	function handlePlaybackRateSelect(rate: PlaybackRate) {
		currentPlaybackRate = rate;
		audioStore.setDefaultPlaybackRate(rate);
		showToast(strings.settings.toastPlaybackRate(rate));
	}

	function handleAutoAdvanceChange(enabled: boolean) {
		autoAdvance = enabled;
		audioStore.setAutoAdvance(enabled);
		showToast(enabled ? strings.settings.toastAutoAdvanceOn : strings.settings.toastAutoAdvanceOff);
	}

	function handleReduceMotionChange(enabled: boolean) {
		reduceMotion = enabled;
		setStoredReduceMotion(enabled);
		void enqueuePreferencesUpdate({ reduceMotion: enabled });
		showToast(
			enabled ? strings.settings.toastReduceMotionOn : strings.settings.toastReduceMotionOff
		);
	}

	function handleWakeLockChange(enabled: boolean) {
		wakeLockEnabled = enabled;
		audioStore.setWakeLockEnabled(enabled);
		showToast(enabled ? strings.settings.toastWakeLockOn : strings.settings.toastWakeLockOff);
	}

	// ── Handlers: Mirror ─────────────────────────────────────────────────────
	function handleMirrorSelect(pref: MirrorPreference) {
		mirrorPref = pref;
		setMirrorPreference(pref);
		showToast(
			strings.settings.toastMirrorSelected(
				mirrorOptions.find((m) => m.value === pref)?.label ?? pref
			)
		);
	}

	async function handleSwitchWebMirror() {
		if (!pairedMirrorUrl || isSwitchingMirror) return;
		isSwitchingMirror = true;
		try {
			await performManualSync();
		} catch {
			// Best effort flush before navigating to the paired domain.
		}
		window.location.assign(pairedMirrorUrl);
	}

	// ── Handlers: Cache ──────────────────────────────────────────────────────
	async function handleConfirmClearCache() {
		isClearing = true;
		try {
			// Cache cleanup must not silently delete the user's offline library.
			const res = await clearAppCache({ clearDownloads: false });
			if (res.success) {
				offlinePages.reset();
				showToast(strings.settings.toastCacheCleared);
			} else {
				showToast(strings.settings.toastCacheClearError);
			}
			storageInfo = await fetchStorageEstimate();
		} finally {
			isClearing = false;
			isClearModalOpen = false;
		}
	}

	let isForceOfflinePending = $state(false);
	let forceOfflineSetupAbort: AbortController | null = null;

	async function handleForceOfflineChange(enabled: boolean) {
		if (isForceOfflinePending) return;

		if (!enabled) {
			await forceOffline.set(false);
			isOnline = navigator.onLine;
			showToast(strings.settings.toastForceOfflineOff);
			return;
		}

		// Keep /settings available offline: its cached HTML must only become
		// app-ready after every chunk it references is in Cache Storage. Otherwise
		// SvelteKit fails to load a chunk in forced mode and reloads in a loop.
		const controller = new AbortController();
		forceOfflineSetupAbort = controller;
		isForceOfflinePending = true;
		const onPageHide = () => controller.abort();
		window.addEventListener('pagehide', onPageHide, { once: true });

		try {
			try {
				const response = await fetch('/settings', {
					headers: { accept: 'text/html' },
					credentials: 'same-origin',
					cache: 'no-store',
					signal: controller.signal
				});
				if (
					response.ok &&
					(response.headers.get('content-type') ?? '').includes('text/html') &&
					typeof caches !== 'undefined'
				) {
					const html = await response.clone().text();
					const cache = await caches.open('pages-auth-cache');
					await cache.put('/settings', response.clone());

					const assetCache = await caches.open('app-assets');
					const assetUrls: string[] = [];
					const addAssetUrl = (value: string) => {
						try {
							const parsed = new URL(value, location.origin);
							if (
								parsed.origin === location.origin &&
								parsed.pathname.startsWith('/_app/immutable/')
							) {
								if (!assetUrls.includes(parsed.href)) assetUrls.push(parsed.href);
							}
						} catch {
							// Ignore malformed resource URLs.
						}
					};
					for (const entry of performance.getEntriesByType('resource')) addAssetUrl(entry.name);
					const linkHeader = response.headers.get('link') ?? '';
					for (const match of linkHeader.matchAll(/_app\/immutable\/[^"',<>\s;]+/g)) {
						addAssetUrl(match[0]);
					}
					for (const match of html.matchAll(/_app\/immutable\/[^"'<>\s]+/g)) {
						addAssetUrl(match[0]);
					}

					// No old 120-entry cap: the settings route loads >120 immutable
					// resources; stopping early left chunks missing after reload.
					for (const url of assetUrls) {
						if (controller.signal.aborted) break;
						try {
							if (await assetCache.match(url)) continue;
							const asset = await fetch(url, { signal: controller.signal });
							if (asset.ok) await assetCache.put(url, asset);
						} catch {
							// Best effort: an aborted navigation retries on the next toggle.
						}
					}
					if (!controller.signal.aborted) await markPageAppReady('/settings');
				}
			} catch {
				// The currently open page is still usable; the warm-up retries later.
			}

			// A reload/navigation while caching must not persist a half-prepared
			// forced mode: the next page would have missing chunks and reload forever.
			if (controller.signal.aborted) return;
			// WebKit needs a moment for Cache Storage writes to become durable for
			// the next document. Do it before switching the worker to forced mode,
			// so a reload during this window aborts cleanly instead of looping.
			await new Promise((resolve) => setTimeout(resolve, 500));
			if (controller.signal.aborted) return;

			await forceOffline.set(true, controller.signal);
			if (controller.signal.aborted) return;
			offlinePages.pause();
			isOnline = false;
			showToast(strings.settings.toastForceOfflineOn);
		} finally {
			window.removeEventListener('pagehide', onPageHide);
			if (forceOfflineSetupAbort === controller) forceOfflineSetupAbort = null;
			isForceOfflinePending = false;
		}
	}

	function handleResumeOfflineCache() {
		pendingManualWarm = false;
		if (forceOffline.enabled) {
			isOfflineResumeModalOpen = true;
			return;
		}
		offlinePages.resume();
	}

	function handleManualOfflineWarm() {
		if (forceOffline.enabled) {
			pendingManualWarm = true;
			isOfflineResumeModalOpen = true;
			return;
		}
		offlinePages.forceStart(
			Boolean(page.data.userId),
			page.data.userRole === 'admin' || page.data.userRole === 'author',
			(page.data.userId as string | null | undefined) ?? null
		);
	}

	async function handleConfirmOfflineResume() {
		await forceOffline.set(false);
		isOfflineResumeModalOpen = false;
		isOnline = navigator.onLine;
		if (pendingManualWarm) {
			pendingManualWarm = false;
			offlinePages.forceStart(
				Boolean(page.data.userId),
				page.data.userRole === 'admin' || page.data.userRole === 'author',
				(page.data.userId as string | null | undefined) ?? null
			);
		} else {
			offlinePages.resume();
		}
		showToast(strings.settings.toastOfflineResumed);
	}

	// ── Handlers: Sync ───────────────────────────────────────────────────────
	async function handleManualSync() {
		if (!isOnline || isSyncing || !isSignedIn) return;
		isSyncing = true;
		try {
			const res = await syncStatus.syncNow();
			if (res.ok) {
				if (res.pushed > 0 && res.pulled) {
					showToast(`Синхронизировано: отправлено ${res.pushed}, получены обновления`);
				} else if (res.pushed > 0) {
					showToast(strings.settings.toastSyncedActions(res.pushed));
				} else if (res.pulled) {
					showToast('Данные обновлены с сервера');
				} else {
					showToast(strings.settings.toastAlreadySynced);
				}
			} else {
				showToast(res.error || strings.settings.toastSyncError);
			}
		} finally {
			isSyncing = false;
		}
	}

	async function handleConfirmClearQueue() {
		await syncStatus.clearOwnedQueue();
		isClearQueueModalOpen = false;
		showToast('Очередь синхронизации очищена');
	}

	function handleOnline() {
		isOnline = !forceOffline.enabled;
		if (!forceOffline.enabled) showToast(strings.settings.toastOnline);
	}

	function handleOffline() {
		isOnline = false;
		showToast(strings.settings.toastOffline);
	}

	onMount(() => {
		forceOffline.init();
		const standalone = window.matchMedia('(display-mode: standalone)');
		const minimalUi = window.matchMedia('(display-mode: minimal-ui)');
		const syncStandalone = () => {
			isPwaStandalone =
				standalone.matches ||
				minimalUi.matches ||
				(window.navigator as Navigator & { standalone?: boolean }).standalone === true;
		};
		syncStandalone();
		standalone.addEventListener('change', syncStandalone);
		minimalUi.addEventListener('change', syncStandalone);
		return () => {
			standalone.removeEventListener('change', syncStandalone);
			minimalUi.removeEventListener('change', syncStandalone);
		};
	});

	function syncControlsFromStore() {
		currentSeekStep = (audioStore.seekStep as SeekStep) || 10;
		currentPlaybackRate = (audioStore.playbackRate as PlaybackRate) || 1;
		autoAdvance = audioStore.autoAdvance;
		reduceMotion = getStoredReduceMotion();
		wakeLockEnabled = audioStore.wakeLockEnabled;
	}

	onMount(() => {
		syncStatus.init();
		// Initialize state from audioStore / storage
		syncControlsFromStore();
		wakeLockSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
		mirrorPref = getMirrorPreference();
		if (!mirrorOptions.some((option) => option.value === mirrorPref)) {
			mirrorPref = 'auto';
			setMirrorPreference('auto');
		}

		// Realtime online status
		if (typeof navigator !== 'undefined') {
			isOnline = navigator.onLine && !forceOffline.enabled;
		}
		window.addEventListener('online', handleOnline);
		window.addEventListener('offline', handleOffline);
		window.addEventListener('hedgehog:user-data-synced', syncControlsFromStore);

		// Initial storage estimate
		void fetchStorageEstimate().then((info) => {
			storageInfo = info;
		});

		return () => {
			window.removeEventListener('online', handleOnline);
			window.removeEventListener('offline', handleOffline);
			window.removeEventListener('hedgehog:user-data-synced', syncControlsFromStore);
		};
	});

	onDestroy(() => {
		if (toastTimer) clearTimeout(toastTimer);
		forceOfflineSetupAbort?.abort();
	});
</script>

<svelte:head>
	<title>{pageTitle(strings.settings.title)}</title>
	<meta name="description" content={strings.settings.metaDescription} />
</svelte:head>

<div class="layout-content py-4 md:py-8">
	<div class="grid w-full items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
		<aside class="min-w-0 space-y-3 lg:sticky lg:top-24">
			<a
				href={resolve('/profile')}
				class="inline-flex items-center gap-1.5 px-1 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
			>
				<ChevronLeft class="h-4 w-4" />
				{settingsUserName}
			</a>
			<div class="flex items-center gap-3 rounded-2xl border border-border/60 bg-card/60 p-3">
				{#if settingsUser}
					<UserAvatar
						src={settingsUserAvatar}
						name={settingsUserName}
						premium={Boolean(page.data.subscriptionActive)}
						size={48}
						decorative
					/>
				{:else}
					<div
						class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"
					>
						<UserRound class="h-6 w-6" />
					</div>
				{/if}
				<div class="min-w-0">
					<p class="truncate text-sm font-semibold">{settingsUserName}</p>
					<p class="truncate text-xs text-muted-foreground">
						{settingsUserId ?? 'Гостевой режим'}
					</p>
				</div>
			</div>

			<!-- eslint-disable svelte/no-navigation-without-resolve -- query section builds resolved settings URL -->
			<nav
				class="grid grid-cols-2 gap-1 pb-1 lg:flex lg:flex-col lg:pb-0"
				aria-label="Разделы настроек"
			>
				<a
					href={resolve('/profile')}
					class="flex min-w-0 items-center gap-2 rounded-xl px-2 py-2.5 text-muted-foreground transition hover:bg-muted/50 hover:text-foreground sm:gap-3 sm:px-3 lg:w-full"
				>
					<span
						class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted/50 sm:h-9 sm:w-9"
					>
						<UserRound class="h-4 w-4" />
					</span>
					<span class="min-w-0 text-left">
						<span class="block text-sm font-medium break-words">Профиль</span>
						<span class="hidden text-xs text-muted-foreground lg:block">
							Имя, аватар и аккаунт
						</span>
					</span>
				</a>
				{#each settingsSections as section (section.id)}
					{@const Icon = section.icon}
					<a
						href={settingsSectionHref(section.id)}
						aria-current={activeSection === section.id ? 'page' : undefined}
						class="flex min-w-0 items-center gap-2 rounded-xl px-2 py-2.5 transition sm:gap-3 sm:px-3 lg:w-full {activeSection ===
						section.id
							? 'bg-muted text-foreground shadow-xs'
							: 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'}"
					>
						<span
							class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-9 sm:w-9 {activeSection ===
							section.id
								? 'bg-primary/15 text-primary'
								: 'bg-muted/50'}"
						>
							<Icon class="h-4 w-4" />
						</span>
						<span class="min-w-0 text-left">
							<span class="block text-sm font-medium break-words">{section.label}</span>
							<span class="hidden text-xs text-muted-foreground lg:block">
								{section.description}
							</span>
						</span>
					</a>
				{/each}
			</nav>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</aside>

		<div class="min-w-0 space-y-5">
			<div class="space-y-1">
				<h1 class="type-page-title">{activeSectionMeta.label}</h1>
				<p class="text-sm text-muted-foreground">{activeSectionMeta.description}</p>
			</div>

			<!-- ─── CARD 1: Audio & Playback ────────────────────────────────────────── -->
			<Card class="border-border/60 shadow-xs {activeSection !== 'audio' ? 'hidden' : ''}">
				<CardHeader class="pb-4">
					<div class="flex items-center gap-2.5">
						<div class="rounded-lg bg-primary/10 p-2 text-primary">
							<SlidersHorizontal class="size-5" />
						</div>
						<div>
							<CardTitle class="text-lg">{strings.settings.audioSection}</CardTitle>
							<CardDescription>
								{strings.settings.seekStepDesc}
							</CardDescription>
						</div>
					</div>
				</CardHeader>
				<CardContent class="space-y-6 pt-2">
					<!-- Seek Step -->
					<div class="space-y-2.5">
						<div class="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
							<span id="seek-step-label" class="text-sm font-medium"
								>{strings.settings.seekStep}</span
							>
							<span class="text-xs text-muted-foreground">{strings.settings.seekStepDesc}</span>
						</div>
						<div
							role="group"
							aria-labelledby="seek-step-label"
							class="grid grid-cols-2 gap-2 sm:grid-cols-4"
						>
							{#each SEEK_STEPS as step (step)}
								<Button
									type="button"
									variant={currentSeekStep === step ? 'default' : 'outline'}
									class="h-10 text-sm font-medium transition"
									onclick={() => handleSeekStepSelect(step)}
								>
									{strings.settings.seekStepSec(step)}
								</Button>
							{/each}
						</div>
					</div>

					<Separator />

					<!-- Default playback rate -->
					<div class="space-y-2.5">
						<div class="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
							<div class="flex items-center gap-1.5">
								<Gauge class="size-4 text-muted-foreground" />
								<span class="text-sm font-medium">{strings.settings.playbackRate}</span>
							</div>
							<span class="text-xs text-muted-foreground">{strings.settings.playbackRateDesc}</span>
						</div>
						<div class="grid grid-cols-3 gap-2 sm:grid-cols-6">
							{#each PLAYBACK_RATES as rate (rate)}
								<Button
									type="button"
									variant={currentPlaybackRate === rate ? 'default' : 'outline'}
									class="h-10 font-mono text-sm font-medium transition"
									onclick={() => handlePlaybackRateSelect(rate)}
								>
									{formatPlaybackRate(rate)}
								</Button>
							{/each}
						</div>
					</div>

					<Separator />

					<!-- Auto advance -->
					<div class="flex items-center justify-between gap-4">
						<div class="space-y-0.5">
							<label for="auto-advance-toggle" class="cursor-pointer text-sm font-medium">
								{strings.settings.autoAdvance}
							</label>
							<p class="text-xs text-muted-foreground">
								{strings.settings.autoAdvanceDesc}
							</p>
						</div>
						<Switch
							id="auto-advance-toggle"
							checked={autoAdvance}
							onCheckedChange={handleAutoAdvanceChange}
							aria-label={strings.settings.autoAdvance}
						/>
					</div>

					<Separator />

					<!-- Keep screen awake -->
					<div class="flex items-center justify-between gap-4">
						<div class="space-y-0.5">
							<label for="wake-lock-toggle" class="cursor-pointer text-sm font-medium">
								{strings.settings.wakeLock}
							</label>
							<p class="text-xs text-muted-foreground">
								{wakeLockSupported
									? strings.settings.wakeLockDesc
									: strings.settings.wakeLockUnsupported}
							</p>
						</div>
						<Switch
							id="wake-lock-toggle"
							checked={wakeLockEnabled}
							disabled={!wakeLockSupported}
							onCheckedChange={handleWakeLockChange}
							aria-label={strings.settings.wakeLock}
						/>
					</div>

					<Separator />

					<!-- Reduce motion (WCAG 2.2.2) -->
					<div class="flex items-center justify-between gap-4">
						<div class="space-y-0.5">
							<label for="reduce-motion-toggle" class="cursor-pointer text-sm font-medium">
								{strings.settings.reduceMotion}
							</label>
							<p class="text-xs text-muted-foreground">
								{strings.settings.reduceMotionDesc}
							</p>
						</div>
						<Switch
							id="reduce-motion-toggle"
							checked={reduceMotion}
							onCheckedChange={handleReduceMotionChange}
							aria-label={strings.settings.reduceMotion}
						/>
					</div>
				</CardContent>
			</Card>

			<!-- ─── CARD 2: Network & CDN mirrors ──────────────────────────────────── -->
			<Card class="border-border/60 shadow-xs {activeSection !== 'network' ? 'hidden' : ''}">
				<CardHeader class="pb-4">
					<div class="flex items-center gap-2.5">
						<div class="rounded-lg bg-primary/10 p-2 text-primary">
							<Globe class="size-5" />
						</div>
						<div>
							<CardTitle class="text-lg">{strings.settings.networkSection}</CardTitle>
							<CardDescription>
								{strings.settings.mirrorPreferenceDesc}
							</CardDescription>
						</div>
					</div>
				</CardHeader>
				<CardContent class="space-y-4 pt-2">
					<div
						class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
						role="radiogroup"
						aria-label={strings.settings.mirrorGroupAria}
					>
						{#each mirrorOptions as opt (opt.value)}
							{@const isSelected = mirrorPref === opt.value}
							<button
								type="button"
								role="radio"
								aria-checked={isSelected}
								tabindex={isSelected ? 0 : -1}
								onkeydown={handleMirrorKeydown}
								class="flex flex-col justify-between rounded-xl border p-4 text-left transition hover:border-primary/50 hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden {isSelected
									? 'border-primary bg-primary/5 shadow-xs'
									: 'border-border/60 bg-card'}"
								onclick={() => handleMirrorSelect(opt.value)}
							>
								<div class="space-y-1">
									<div class="flex items-center justify-between">
										<span
											class="text-sm font-semibold {isSelected
												? 'text-primary'
												: 'text-foreground'}"
										>
											{opt.label}
										</span>
										{#if isSelected}
											<div
												class="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground"
											>
												<Check class="size-3 stroke-3" />
											</div>
										{/if}
									</div>
									<p class="text-xs leading-relaxed text-muted-foreground">
										{opt.description}
									</p>
								</div>
							</button>
						{/each}
					</div>

					<!-- Active host badge -->
					<div
						class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/50 bg-muted/30 p-3 sm:px-4"
					>
						<div class="flex items-center gap-2 text-xs text-muted-foreground">
							<Server class="size-4 text-primary" />
							<span>{strings.settings.activeHostLabel}</span>
						</div>
						<Badge variant="outline" class="font-mono text-xs font-medium">
							{activeHost}
						</Badge>
					</div>

					{#if pairedMirrorUrl}
						<div
							class="flex flex-col gap-3 rounded-xl border border-border/60 bg-muted/20 p-3.5 sm:flex-row sm:items-center sm:justify-between"
						>
							<div class="space-y-1">
								<p class="text-sm font-medium">
									{currentHostIsRu
										? strings.settings.domainMainLabel
										: strings.settings.domainRuLabel}
								</p>
								<p class="text-xs text-muted-foreground">
									{strings.settings.domainSwitchDesc}
								</p>
							</div>
							<Button
								type="button"
								variant="outline"
								size="sm"
								class="shrink-0"
								disabled={isSwitchingMirror}
								onclick={handleSwitchWebMirror}
							>
								<ArrowUpDown class="mr-2 size-4" />
								{isSwitchingMirror
									? strings.settings.switchingMirror
									: currentHostIsRu
										? strings.settings.switchToMainDomain
										: strings.settings.switchToRuMirror}
							</Button>
						</div>
					{/if}
				</CardContent>
			</Card>

			<!-- ─── CARD 3: Storage & Cache ──────────────────────────────────────── -->
			<Card class="border-border/60 shadow-xs {activeSection !== 'storage' ? 'hidden' : ''}">
				<CardHeader class="pb-4">
					<div class="flex items-center gap-2.5">
						<div class="rounded-lg bg-primary/10 p-2 text-primary">
							<HardDrive class="size-5" />
						</div>
						<div>
							<CardTitle class="text-lg">{strings.settings.storageSection}</CardTitle>
							<CardDescription>
								{strings.settings.storageUsage}
							</CardDescription>
						</div>
					</div>
				</CardHeader>
				<CardContent class="space-y-6 pt-2">
					<!-- Storage estimate -->
					<div class="space-y-2">
						<div class="flex items-center justify-between text-sm">
							<span class="font-medium">{strings.settings.storageUsage}</span>
							<span class="font-mono text-xs text-muted-foreground">
								{strings.settings.storageUsedSummary(
									storageInfo.formattedUsage,
									storageInfo.formattedQuota,
									storageInfo.percentage
								)}
							</span>
						</div>
						<Progress
							value={storageInfo.percentage}
							aria-label={strings.settings.storageUsage}
							class="h-2"
						/>
					</div>

					<Separator />

					{#if isPwaStandalone}
						<div class="flex items-center justify-between gap-4">
							<div class="space-y-0.5">
								<label for="force-offline-toggle" class="cursor-pointer text-sm font-medium">
									{strings.settings.forceOfflineTitle}
								</label>
								<p class="text-xs text-muted-foreground">
									{strings.settings.forceOfflineDesc}
								</p>
							</div>
							<Switch
								id="force-offline-toggle"
								checked={forceOffline.enabled}
								disabled={isForceOfflinePending}
								onCheckedChange={handleForceOfflineChange}
								aria-label={strings.settings.forceOfflineTitle}
							/>
						</div>

						<Separator />
					{/if}

					<!-- PWA page prefetch progress -->
					<div class="space-y-3">
						<div class="flex items-center justify-between gap-3">
							<div class="space-y-0.5">
								<span class="text-sm font-medium">{strings.settings.pwaWarmTitle}</span>
								<p class="text-xs text-muted-foreground">
									{offlinePages.state.status === 'done'
										? strings.settings.pwaWarmDone
										: offlinePages.state.paused
											? strings.settings.pwaWarmPaused
											: offlinePages.state.status === 'running'
												? strings.settings.pwaWarmRunning(offlinePages.label)
												: offlinePages.state.status === 'preparing'
													? strings.settings.pwaWarmPreparing
													: strings.settings.pwaWarmIdle}
								</p>
							</div>
							<Badge variant="secondary" class="shrink-0 font-mono text-xs">
								{offlinePages.state.completed}/{offlinePages.state.total}
							</Badge>
						</div>
						<Progress
							value={Math.min(
								100,
								offlinePages.state.bytesTotal
									? (offlinePages.state.bytesDone / offlinePages.state.bytesTotal) * 100
									: offlinePages.state.total
										? (offlinePages.state.completed / offlinePages.state.total) * 100
										: 0
							)}
							aria-label={strings.settings.pwaWarmProgressAria}
							class="h-2"
						/>
						<div class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
							<span
								>{strings.layout.offlineSavingObjects(
									offlinePages.state.completed,
									offlinePages.state.total
								)}</span
							>
							{#if offlinePages.state.bytesTotal > 0}
								<span
									>{formatOfflineBytes(offlinePages.state.bytesDone)} / {formatOfflineBytes(
										offlinePages.state.bytesTotal
									)}</span
								>
								<span
									>{strings.settings.pwaWarmRemaining(
										formatOfflineEta(offlinePages.state.etaSeconds)
									)}</span
								>
							{/if}
						</div>
						<div class="flex flex-wrap items-center gap-2">
							{#if offlinePages.state.status === 'running' || offlinePages.state.paused}
								<Button
									type="button"
									variant="outline"
									size="sm"
									onclick={() =>
										offlinePages.state.paused ? handleResumeOfflineCache() : offlinePages.pause()}
								>
									{offlinePages.state.paused
										? strings.settings.pwaWarmResumeBtn
										: strings.settings.pwaWarmPauseBtn}
								</Button>
							{/if}
							{#if isOnline && (!offlineWarmAllowed || offlinePages.state.status === 'idle' || offlinePages.state.status === 'done')}
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={offlinePages.state.status === 'preparing' ||
										offlinePages.state.status === 'running'}
									onclick={handleManualOfflineWarm}
								>
									{offlinePages.state.status === 'done'
										? strings.settings.pwaWarmRefreshBtn
										: strings.settings.pwaWarmStartBtn}
								</Button>
							{/if}
						</div>
					</div>

					<Separator />

					<!-- Downloaded offline chapters -->
					<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
						<div class="space-y-0.5">
							<div class="flex items-center gap-2">
								<Layers class="size-4 text-muted-foreground" />
								<span class="text-sm font-medium">{strings.settings.offlineChaptersTitle}</span>
							</div>
							<p class="text-xs text-muted-foreground">
								{strings.settings.offlineChaptersDesc(page.url.hostname)}
							</p>
						</div>
						<Badge variant="secondary" class="w-fit font-mono text-xs">
							{downloadsCountQuery.data}
							{pluralRu(downloadsCountQuery.data, ...strings.books.chapterForms)}
						</Badge>
					</div>

					<Separator />

					<!-- Clear Cache Button -->
					<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
						<div class="space-y-0.5">
							<span class="text-sm font-medium text-destructive"
								>{strings.settings.clearCacheBtn}</span
							>
							<p class="text-xs text-muted-foreground">
								{strings.settings.clearCacheDesc}
							</p>
						</div>
						<Button
							type="button"
							variant="destructive"
							size="sm"
							onclick={() => (isClearModalOpen = true)}
						>
							<Trash2 class="mr-1.5 size-4" />
							{strings.settings.clearCacheBtn}
						</Button>
					</div>
				</CardContent>
			</Card>

			<!-- ─── CARD 4: Sync & Offline ─────────────────────────────────────────── -->
			<Card id="sync" class="border-border/60 shadow-xs {activeSection !== 'sync' ? 'hidden' : ''}">
				<CardHeader class="pb-4">
					<div class="flex items-center justify-between gap-2">
						<div class="flex items-center gap-2.5">
							<div class="rounded-lg bg-primary/10 p-2 text-primary">
								<ArrowUpDown class="size-5" />
							</div>
							<div>
								<CardTitle class="text-lg">{strings.settings.syncSection}</CardTitle>
								<CardDescription>
									{strings.settings.syncStatus}
								</CardDescription>
							</div>
						</div>
						{#if isSignedIn && syncStatus.lastSyncedAt}
							<span class="text-xs text-muted-foreground">
								Обновлено: {formatRelativeTime(new Date(syncStatus.lastSyncedAt))}
							</span>
						{/if}
					</div>
				</CardHeader>
				<CardContent class="space-y-6 pt-2">
					<!-- Online status -->
					<div class="flex items-center justify-between">
						<div class="space-y-0.5">
							<span class="text-sm font-medium">{strings.settings.connectionStatusTitle}</span>
							<p class="text-xs text-muted-foreground">{strings.settings.connectionStatusDesc}</p>
						</div>
						{#if isOnline}
							<div
								class="flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400"
							>
								<span class="relative flex size-2">
									<span
										class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"
									></span>
									<span class="relative inline-flex size-2 rounded-full bg-emerald-500"></span>
								</span>
								<Wifi class="size-3.5" />
								<span>{strings.settings.statusOnline}</span>
							</div>
						{:else}
							<div
								class="flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-600 dark:text-amber-400"
							>
								<span class="size-2 rounded-full bg-amber-500"></span>
								<WifiOff class="size-3.5" />
								<span>{strings.settings.statusOffline}</span>
							</div>
						{/if}
					</div>

					<Separator />

					<!-- Sync queue count & inspector -->
					<div class="space-y-3">
						<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<div class="space-y-0.5">
								<span class="text-sm font-medium">{strings.settings.queueCount}</span>
								<p class="text-xs text-muted-foreground">
									{strings.settings.queueCountDesc}
								</p>
							</div>
							<div class="flex items-center gap-2">
								<Badge
									variant={syncStatus.pendingCount > 0 ? 'default' : 'secondary'}
									class="w-fit font-mono text-xs"
								>
									{syncStatus.pendingCount}
									{pluralRu(syncStatus.pendingCount, ...strings.settings.operationForms)}
								</Badge>
								{#if syncStatus.pendingCount > 0}
									<Button
										type="button"
										variant="ghost"
										size="sm"
										class="h-7 gap-1 px-2 text-xs"
										onclick={() => (queueExpanded = !queueExpanded)}
									>
										<span>{queueExpanded ? 'Скрыть' : 'Показать'}</span>
										<ChevronDown
											class="size-3.5 transition-transform {queueExpanded ? 'rotate-180' : ''}"
										/>
									</Button>
								{/if}
							</div>
						</div>

						{#if syncStatus.lastError}
							<p
								class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
							>
								Последняя ошибка: {syncStatus.lastError}
							</p>
						{/if}

						{#if queueExpanded && syncStatus.pendingItems.length > 0}
							<div class="space-y-2 rounded-xl border border-border/60 bg-muted/20 p-3">
								<ul class="max-h-60 space-y-1.5 overflow-y-auto overscroll-contain pr-1">
									{#each syncStatus.pendingItems as item (item.id)}
										<li
											class="flex items-center justify-between gap-2 rounded-lg border border-border/40 bg-background/80 px-2.5 py-2 text-xs"
										>
											<div class="min-w-0">
												<p class="truncate font-medium text-foreground">{item.label}</p>
												<p class="truncate text-xs text-muted-foreground">
													{item.detail} · {formatRelativeTime(new Date(item.timestamp))}
												</p>
											</div>
											<Button
												type="button"
												variant="ghost"
												size="icon"
												class="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
												title="Удалить из очереди"
												aria-label="Удалить действие из очереди"
												onclick={() => void syncStatus.removeQueueItem(item.id)}
											>
												<X class="size-3.5" />
											</Button>
										</li>
									{/each}
								</ul>
								<div class="flex justify-end">
									<Button
										type="button"
										variant="ghost"
										size="sm"
										class="h-7 text-xs text-muted-foreground hover:text-destructive"
										onclick={() => (isClearQueueModalOpen = true)}
									>
										<Trash2 class="mr-1 size-3.5" />
										Очистить очередь
									</Button>
								</div>
							</div>
						{/if}
					</div>

					<Separator />

					<!-- Manual sync trigger -->
					<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
						<div class="space-y-0.5">
							<span class="text-sm font-medium">{strings.settings.syncNowBtn}</span>
							<p class="text-xs text-muted-foreground">
								{#if isSignedIn}
									Отправить локальные изменения и получить обновления с сервера
								{:else}
									Войдите в аккаунт для двухсторонней синхронизации между устройствами
								{/if}
							</p>
						</div>
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={!isOnline || isSyncing || !isSignedIn}
							onclick={handleManualSync}
						>
							<RefreshCw class="mr-1.5 size-4 {isSyncing ? 'animate-spin' : ''}" />
							{isSyncing ? strings.settings.syncingEllipsis : strings.settings.syncNowBtn}
						</Button>
					</div>
				</CardContent>
			</Card>

			<div class={activeSection === 'notifications' ? '' : 'hidden'}>
				<NotificationSettings
					preferences={page.data.notificationPreferences}
					pushPublicKey={page.data.pushPublicKey}
					pushConfigured={page.data.pushConfigured}
					pushSubscriptionCount={page.data.pushSubscriptionCount}
					telegramLinked={page.data.telegramLinked}
					telegramConfigured={page.data.telegramConfigured}
					{isSignedIn}
				/>
			</div>
		</div>
	</div>
</div>

<!-- Resume PWA caching in forced offline mode -->
<ConfirmModal
	bind:open={isOfflineResumeModalOpen}
	title={strings.settings.resumeOfflineModalTitle}
	description={strings.settings.resumeOfflineModalDesc}
	confirmLabel={strings.settings.resumeOfflineModalConfirm}
	cancelLabel={strings.common.cancel}
	onConfirm={handleConfirmOfflineResume}
	onCancel={() => (isOfflineResumeModalOpen = false)}
/>

<!-- Cache clear confirmation modal -->
<ConfirmModal
	bind:open={isClearModalOpen}
	title={strings.settings.clearCacheModalTitle}
	description={strings.settings.clearCacheModalDesc}
	confirmLabel={strings.settings.clearCacheModalConfirm}
	cancelLabel={strings.common.cancel}
	confirming={isClearing}
	onConfirm={handleConfirmClearCache}
	onCancel={() => (isClearModalOpen = false)}
/>

<ConfirmModal
	bind:open={isClearQueueModalOpen}
	title="Очистить очередь синхронизации?"
	description="Неотправленные локальные изменения из очереди будут удалены без отправки на сервер."
	confirmLabel="Очистить очередь"
	cancelLabel={strings.common.cancel}
	destructive={true}
	onConfirm={handleConfirmClearQueue}
	onCancel={() => (isClearQueueModalOpen = false)}
/>

<!-- Toast notification feedback -->
{#if toastMessage}
	<div
		transition:fade={{ duration: 150 }}
		role="status"
		aria-live="polite"
		class="fixed right-6 bottom-24 z-50 flex items-center gap-2 rounded-xl border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-xl backdrop-blur-md"
	>
		<CheckCircle2 class="size-4 shrink-0 text-emerald-500" />
		<span>{toastMessage}</span>
	</div>
{/if}
