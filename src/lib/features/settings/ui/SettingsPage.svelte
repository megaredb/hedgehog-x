<script lang="ts">
	import { pageTitle, strings } from '$lib/shared/constants';
	import { onMount, onDestroy } from 'svelte';
	import { page } from '$app/state';
	import NotificationSettings from '$lib/features/settings/ui/NotificationSettings.svelte';
	import { resolveUserAvatarSrc } from '$lib/shared/lib/user-avatar';
	import type { SiteMirror } from '$lib/shared/types';
	import {
		AppearanceSettingsSection,
		AudioSettingsSection,
		NetworkSettingsSection,
		SettingsConfirmDialogs,
		SettingsSidebar,
		SettingsToast,
		StorageSettingsSection,
		SyncSettingsSection,
		getSettingsSectionMeta,
		resolveSettingsSection
	} from './parts';
	import { createSettingsNetworkController } from './settings-network-controller.svelte';
	import { createSettingsPlaybackController } from './settings-playback-controller.svelte';
	import { createSettingsStorageController } from './settings-storage-controller.svelte';
	import { createSettingsSyncController } from './settings-sync-controller.svelte';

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

	const playback = createSettingsPlaybackController({ showToast });
	const sync = createSettingsSyncController({
		showToast,
		getSignedIn: () => Boolean(page.data.userId)
	});
	const network = createSettingsNetworkController({
		getUrl: () => page.url,
		getMirrors: () => page.data.mirrors as SiteMirror[] | undefined,
		showToast
	});
	const storage = createSettingsStorageController({
		showToast,
		setOnline: sync.setOnline,
		getWarmScope: () => ({
			signedIn: Boolean(page.data.userId),
			isAdmin: page.data.userRole === 'admin' || page.data.userRole === 'author',
			userId: (page.data.userId as string | null | undefined) ?? null
		}),
		getOfflineWarmAll: () => Boolean(page.data.offlineWarmAll)
	});

	onMount(() => {
		const stopPwaStandalone = storage.init();
		playback.init();
		network.init();
		sync.init();
		return () => {
			stopPwaStandalone();
			playback.destroy();
			sync.destroy();
		};
	});

	onDestroy(() => {
		if (toastTimer) clearTimeout(toastTimer);
		storage.destroy();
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
			premiumLifetime={Boolean(page.data.subscriptionLifetime)}
		/>

		<div class="min-w-0 space-y-5" data-guide="settings-overview">
			<div class="space-y-1">
				<h1 class="type-page-title">{activeSectionMeta.label}</h1>
				<p class="text-sm text-muted-foreground">{activeSectionMeta.description}</p>
			</div>

			<AudioSettingsSection
				active={activeSection === 'audio'}
				seekStep={playback.currentSeekStep}
				playbackRate={playback.currentPlaybackRate}
				autoAdvance={playback.autoAdvance}
				reduceMotion={playback.reduceMotion}
				wakeLockEnabled={playback.wakeLockEnabled}
				wakeLockSupported={playback.wakeLockSupported}
				onSeekStepChange={playback.handleSeekStepSelect}
				onPlaybackRateChange={playback.handlePlaybackRateSelect}
				onAutoAdvanceChange={playback.handleAutoAdvanceChange}
				onWakeLockChange={playback.handleWakeLockChange}
				onReduceMotionChange={playback.handleReduceMotionChange}
			/>

			<NetworkSettingsSection
				active={activeSection === 'network'}
				options={network.mirrorOptions}
				preference={network.mirrorPref}
				activeHost={network.activeHost}
				pairedMirrorUrl={network.pairedMirrorUrl}
				currentHostIsRu={network.currentHostIsRu}
				isSwitching={network.isSwitchingMirror}
				onSelect={network.handleMirrorSelect}
				onSwitchHost={network.handleSwitchWebMirror}
			/>

			<StorageSettingsSection
				active={activeSection === 'storage'}
				storageInfo={storage.storageInfo}
				isPwaStandalone={storage.isPwaStandalone}
				forceOfflineEnabled={storage.forceOfflineEnabled}
				isForceOfflinePending={storage.isForceOfflinePending}
				onForceOfflineChange={storage.handleForceOfflineChange}
				offlineWarmAllowed={storage.offlineWarmAllowed}
				isOnline={sync.isOnline}
				warm={storage.warm}
				warmLabel={storage.warmLabel}
				downloadsCount={storage.downloadsCount}
				hostname={page.url.hostname}
				onPauseResume={storage.handlePauseResumeOfflineWarm}
				onManualWarm={storage.handleManualOfflineWarm}
				onClearCache={storage.openClearModal}
			/>

			<SyncSettingsSection
				active={activeSection === 'sync'}
				isOnline={sync.isOnline}
				isSignedIn={sync.isSignedIn}
				isSyncing={sync.isSyncing}
				pendingCount={sync.pendingCount}
				pendingItems={sync.pendingItems}
				lastError={sync.lastError}
				lastSyncedAt={sync.lastSyncedAt}
				onManualSync={sync.handleManualSync}
				onRemoveQueueItem={sync.removeQueueItem}
				onClearQueue={sync.openClearQueueModal}
			/>

			<AppearanceSettingsSection
				active={activeSection === 'appearance'}
				snowfallEnabled={Boolean(page.data.snowfallEnabled)}
			/>

			<div class={activeSection === 'notifications' ? '' : 'hidden'}>
				<NotificationSettings
					preferences={page.data.notificationPreferences}
					pushPublicKey={page.data.pushPublicKey}
					pushConfigured={page.data.pushConfigured}
					pushSubscriptionCount={page.data.pushSubscriptionCount}
					telegramLinked={page.data.telegramLinked}
					telegramConfigured={page.data.telegramConfigured}
					isSignedIn={sync.isSignedIn}
				/>
			</div>
		</div>
	</div>
</div>

<SettingsConfirmDialogs {storage} {sync} />

<!-- Toast notification feedback -->
{#if toastMessage}
	<SettingsToast message={toastMessage} />
{/if}
