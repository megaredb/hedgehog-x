<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import NotificationSettings from '$lib/features/settings/ui/NotificationSettings.svelte';
	import {
		AudioSettingsSection,
		NetworkSettingsSection,
		StorageSettingsSection,
		SyncSettingsSection,
		DEFAULT_NOTIFICATION_PREFERENCES,
		type OfflineWarmState
	} from '$lib/features/settings/ui/parts';
	import {
		formatStorageEstimate,
		type StorageEstimateInfo
	} from '$lib/features/settings/model/settings-helpers';
	import { strings } from '$lib/shared/constants';

	const MB = 1024 * 1024;
	const noop = () => {};

	function storageInfo(usage: number, quota: number): StorageEstimateInfo {
		const formatted = formatStorageEstimate(usage, quota);
		return {
			usage,
			quota,
			formattedUsage: formatted.usedFormatted,
			formattedQuota: formatted.quotaFormatted,
			percentage: formatted.percentage
		};
	}

	// Demo props: the page state is replaced with representative fixtures only.
	const mirrorOptions = [
		{
			value: 'auto',
			label: strings.settings.mirrorAutoLabel,
			description: strings.settings.mirrorAutoDesc
		},
		{ value: 'ru', label: 'RU-зеркало', description: 'ru.hedgehog-inc.localhost' },
		{ value: 'main', label: 'Основной домен', description: 'hedgehog-inc.localhost' }
	];

	const runningWarm: OfflineWarmState = {
		status: 'running',
		paused: false,
		completed: 42,
		total: 100,
		bytesDone: 12.6 * MB,
		bytesTotal: 30 * MB,
		etaSeconds: 45
	};
	const doneWarm: OfflineWarmState = {
		status: 'done',
		paused: false,
		completed: 100,
		total: 100,
		bytesDone: 30 * MB,
		bytesTotal: 30 * MB,
		etaSeconds: 0
	};

	const queueItems = [
		{
			id: 101,
			label: 'Прогресс главы',
			detail: 'Глава 12. Ночной эфир · 42%',
			timestamp: Date.now() - 4 * 60 * 1000
		},
		{
			id: 102,
			label: 'Лайк главы',
			detail: 'Глава 12. Ночной эфир',
			timestamp: Date.now() - 12 * 60 * 1000
		}
	];
</script>

<Specimen
	file="src/lib/features/settings/ui/parts/AudioSettingsSection.svelte"
	provenance="real"
	note="w19 account-settings: AudioSettingsSection → SettingsSectionCard + SettingsToggleRow; демо-props: seekStep/playbackRate/флаги, callbacks no-op"
>
	<div class="ub-state-grid">
		<StateCell state="audio · 10 с / 1× / wake lock supported" provenance="real">
			<div class="w-[620px] max-w-full">
				<AudioSettingsSection
					active
					seekStep={10}
					playbackRate={1}
					autoAdvance={true}
					reduceMotion={false}
					wakeLockEnabled={true}
					wakeLockSupported={true}
					onSeekStepChange={noop}
					onPlaybackRateChange={noop}
					onAutoAdvanceChange={noop}
					onWakeLockChange={noop}
					onReduceMotionChange={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="audio · 30 с / 1.5× / wake lock unsupported" provenance="real">
			<div class="w-[620px] max-w-full">
				<AudioSettingsSection
					active
					seekStep={30}
					playbackRate={1.5}
					autoAdvance={false}
					reduceMotion={true}
					wakeLockEnabled={false}
					wakeLockSupported={false}
					onSeekStepChange={noop}
					onPlaybackRateChange={noop}
					onAutoAdvanceChange={noop}
					onWakeLockChange={noop}
					onReduceMotionChange={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/settings/ui/parts/NetworkSettingsSection.svelte"
	provenance="real"
	note="w19 account-settings: NetworkSettingsSection — roving-radio зеркал (rovingRadioIndex); демо-props: 3 опции, активный хост и paired URL; onSelect/onSwitchHost no-op"
>
	<div class="ub-state-grid">
		<StateCell state="network · auto · без paired mirror" provenance="real">
			<div class="w-[620px] max-w-full">
				<NetworkSettingsSection
					active
					options={mirrorOptions}
					preference="auto"
					activeHost="hedgehog-inc.localhost"
					pairedMirrorUrl={null}
					currentHostIsRu={false}
					isSwitching={false}
					onSelect={noop}
					onSwitchHost={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="network · RU-зеркало · переход на основной домен" provenance="real">
			<div class="w-[620px] max-w-full">
				<NetworkSettingsSection
					active
					options={mirrorOptions}
					preference="ru"
					activeHost="ru.hedgehog-inc.localhost"
					pairedMirrorUrl="https://hedgehog-inc.localhost/settings"
					currentHostIsRu={true}
					isSwitching={false}
					onSelect={noop}
					onSwitchHost={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="network · switching" provenance="real">
			<div class="w-[620px] max-w-full">
				<NetworkSettingsSection
					active
					options={mirrorOptions}
					preference="ru"
					activeHost="ru.hedgehog-inc.localhost"
					pairedMirrorUrl="https://hedgehog-inc.localhost/settings"
					currentHostIsRu={false}
					isSwitching={true}
					onSelect={noop}
					onSwitchHost={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/settings/ui/parts/StorageSettingsSection.svelte"
	provenance="real"
	note="w19 account-settings: StorageSettingsSection + offlineWarm helpers; демо-props: storageInfo 154 МБ / 1 ГБ, PWA standalone, warm running 42% и done без PWA; callbacks no-op"
>
	<div class="ub-state-grid">
		<StateCell state="storage · PWA running · 42/100 · 42%" provenance="real">
			<div class="w-[620px] max-w-full">
				<StorageSettingsSection
					active
					storageInfo={storageInfo(154 * MB, 1024 * MB)}
					isPwaStandalone={true}
					forceOfflineEnabled={false}
					isForceOfflinePending={false}
					offlineWarmAllowed={true}
					isOnline={true}
					warm={runningWarm}
					warmLabel="Глава 12. Ночной эфир"
					downloadsCount={12}
					hostname="hedgehog-inc.localhost"
					onForceOfflineChange={noop}
					onPauseResume={noop}
					onManualWarm={noop}
					onClearCache={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="storage · warm done · без PWA" provenance="real">
			<div class="w-[620px] max-w-full">
				<StorageSettingsSection
					active
					storageInfo={storageInfo(0, 0)}
					isPwaStandalone={false}
					forceOfflineEnabled={false}
					isForceOfflinePending={false}
					offlineWarmAllowed={false}
					isOnline={true}
					warm={doneWarm}
					warmLabel="Глава 12. Ночной эфир"
					downloadsCount={0}
					hostname="hedgehog-inc.localhost"
					onForceOfflineChange={noop}
					onPauseResume={noop}
					onManualWarm={noop}
					onClearCache={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/settings/ui/parts/SyncSettingsSection.svelte"
	provenance="real"
	note="w19 account-settings: SyncSettingsSection — статус сети, очередь, ручная синхронизация; демо-props: 2 queue item, lastSyncedAt/ lastError, queueInitiallyExpanded только для витрины; callbacks no-op"
>
	<div class="ub-state-grid">
		<StateCell state="sync · online · 2 операции · инспектор раскрыт" provenance="real">
			<div class="w-[620px] max-w-full">
				<SyncSettingsSection
					active
					isOnline={true}
					isSignedIn={true}
					isSyncing={false}
					pendingCount={2}
					pendingItems={queueItems}
					lastError={null}
					lastSyncedAt={Date.now() - 5 * 60 * 1000}
					queueInitiallyExpanded={true}
					onManualSync={noop}
					onRemoveQueueItem={noop}
					onClearQueue={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="sync · offline · lastError" provenance="real">
			<div class="w-[620px] max-w-full">
				<SyncSettingsSection
					active
					isOnline={false}
					isSignedIn={true}
					isSyncing={false}
					pendingCount={1}
					pendingItems={queueItems.slice(0, 1)}
					lastError="Не удалось подключиться к серверу"
					lastSyncedAt={Date.now() - 60 * 60 * 1000}
					onManualSync={noop}
					onRemoveQueueItem={noop}
					onClearQueue={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="sync · guest · кнопка выключена" provenance="real">
			<div class="w-[620px] max-w-full">
				<SyncSettingsSection
					active
					isOnline={true}
					isSignedIn={false}
					isSyncing={false}
					pendingCount={0}
					pendingItems={[]}
					lastError={null}
					lastSyncedAt={null}
					onManualSync={noop}
					onRemoveQueueItem={noop}
					onClearQueue={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/settings/ui/NotificationSettings.svelte"
	provenance="real"
	note="w19 account-settings: NotificationSettings → NotificationMethodsSection/Telegram/PreferenceSections/NotificationToggleRow; демо-props: preferences=DEFAULT, VAPID demo-key, telegram linked, count 2; guest-ветка без данных"
>
	<div class="ub-state-grid">
		<StateCell state="notifications · guest · sign-in notice" provenance="real">
			<div class="w-[620px] max-w-full">
				<NotificationSettings
					preferences={null}
					pushPublicKey={null}
					pushConfigured={false}
					pushSubscriptionCount={0}
					telegramLinked={false}
					telegramConfigured={false}
					isSignedIn={false}
				/>
			</div>
		</StateCell>
		<StateCell
			state="notifications · signed in · demo preferences · telegram linked"
			provenance="real"
		>
			<div class="w-[620px] max-w-full">
				<NotificationSettings
					preferences={DEFAULT_NOTIFICATION_PREFERENCES}
					pushPublicKey="demo-vapid-public-key"
					pushConfigured={true}
					pushSubscriptionCount={2}
					telegramLinked={true}
					telegramConfigured={true}
					isSignedIn={true}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>
