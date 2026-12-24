<script lang="ts">
	import { pageTitle } from '$lib/shared/constants';
	import { onMount, onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { audioStore } from '$lib/features/audio-player';
	import { db } from '$lib/features/offline-db';
	import { useDexie } from '$lib/features/offline-db';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import NotificationSettings from '$lib/features/settings/ui/NotificationSettings.svelte';
	import { syncStatus } from '$lib/features/services';
	import { subscribePwaStandalone } from '$lib/shared/lib/device';
	import {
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
	} from '$lib/features/settings/model/settings-helpers';
	import { strings } from '$lib/shared/constants';
	import { getStoredReduceMotion, setStoredReduceMotion } from '$lib/shared/settings';
	import { enqueuePreferencesUpdate } from '$lib/features/services';
	import { getPairedMirrorUrl, isRuHost, mirrorOption } from '$lib/shared/lib/utils';
	import { offlinePages } from '$lib/features/offline-pages/offline-pages.svelte';
	import { resolveUserAvatarSrc } from '$lib/shared/lib/user-avatar';
	import { forceOffline } from '$lib/features/client';
	import { markPageAppReady } from '$lib/shared/lib/page-cache';
	import type { SiteMirror } from '$lib/shared/types';
	import {
		AudioSettingsSection,
		NetworkSettingsSection,
		SettingsSidebar,
		SettingsToast,
		StorageSettingsSection,
		SyncSettingsSection,
		getSettingsSectionMeta,
		resolveSettingsSection
	} from './parts';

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

	const mirrorOptions = $derived([
		{
			value: 'auto',
			label: strings.settings.mirrorAutoLabel,
			description: strings.settings.mirrorAutoDesc
		},
		...((page.data.mirrors as SiteMirror[] | undefined) ?? [])
			.filter((mirror) => mirror.enabled)
			.map(mirrorOption)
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

	const activeSection = $derived(resolveSettingsSection(page.url));
	const activeSectionMeta = $derived(getSettingsSectionMeta(activeSection));
	const settingsUser = $derived(page.data.ssrUser ?? null);
	const settingsUserName = $derived(settingsUser?.customName ?? settingsUser?.name ?? 'Гость');
	const settingsUserId = $derived(settingsUser?.id ?? null);
	const settingsUserAvatar = $derived(resolveUserAvatarSrc(settingsUser));

	// ── Feedback toast ───────────────────────────────────────────────────────
	let toastMessage = $state<string | null>(null);
	let toastTimer: ReturnType<typeof setTimeout> | null = null;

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

	function handlePauseResumeOfflineWarm() {
		if (offlinePages.state.paused) handleResumeOfflineCache();
		else offlinePages.pause();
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
		return subscribePwaStandalone((standalone) => {
			isPwaStandalone = standalone;
		});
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
		<SettingsSidebar
			{activeSection}
			hasUser={Boolean(settingsUser)}
			userName={settingsUserName}
			userId={settingsUserId}
			userAvatar={settingsUserAvatar}
			premium={Boolean(page.data.subscriptionActive)}
		/>

		<div class="min-w-0 space-y-5">
			<div class="space-y-1">
				<h1 class="type-page-title">{activeSectionMeta.label}</h1>
				<p class="text-sm text-muted-foreground">{activeSectionMeta.description}</p>
			</div>

			<AudioSettingsSection
				active={activeSection === 'audio'}
				seekStep={currentSeekStep}
				playbackRate={currentPlaybackRate}
				{autoAdvance}
				{reduceMotion}
				{wakeLockEnabled}
				{wakeLockSupported}
				onSeekStepChange={handleSeekStepSelect}
				onPlaybackRateChange={handlePlaybackRateSelect}
				onAutoAdvanceChange={handleAutoAdvanceChange}
				onWakeLockChange={handleWakeLockChange}
				onReduceMotionChange={handleReduceMotionChange}
			/>

			<NetworkSettingsSection
				active={activeSection === 'network'}
				options={mirrorOptions}
				preference={mirrorPref}
				{activeHost}
				{pairedMirrorUrl}
				{currentHostIsRu}
				isSwitching={isSwitchingMirror}
				onSelect={handleMirrorSelect}
				onSwitchHost={handleSwitchWebMirror}
			/>

			<StorageSettingsSection
				active={activeSection === 'storage'}
				{storageInfo}
				{isPwaStandalone}
				forceOfflineEnabled={forceOffline.enabled}
				{isForceOfflinePending}
				onForceOfflineChange={handleForceOfflineChange}
				{offlineWarmAllowed}
				{isOnline}
				warm={offlinePages.state}
				warmLabel={offlinePages.label}
				downloadsCount={downloadsCountQuery.data}
				hostname={page.url.hostname}
				onPauseResume={handlePauseResumeOfflineWarm}
				onManualWarm={handleManualOfflineWarm}
				onClearCache={() => (isClearModalOpen = true)}
			/>

			<SyncSettingsSection
				active={activeSection === 'sync'}
				{isOnline}
				{isSignedIn}
				{isSyncing}
				pendingCount={syncStatus.pendingCount}
				pendingItems={syncStatus.pendingItems}
				lastError={syncStatus.lastError}
				lastSyncedAt={syncStatus.lastSyncedAt}
				onManualSync={handleManualSync}
				onRemoveQueueItem={(id) => void syncStatus.removeQueueItem(id)}
				onClearQueue={() => (isClearQueueModalOpen = true)}
			/>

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
	<SettingsToast message={toastMessage} />
{/if}
