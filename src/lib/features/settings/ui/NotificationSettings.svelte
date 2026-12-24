<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import {
		getCurrentPushSubscription,
		getPushPermission,
		isPushSupported,
		subscribePushOnThisDevice,
		syncPushSubscriptionWithServer,
		unsubscribePushOnThisDevice,
		type PushPermissionState
	} from '$lib/features/client';
	import { enqueuePreferencesUpdate } from '$lib/features/services';
	import type { NotificationPreferenceFieldKey } from '$lib/shared/settings';
	import type { NotificationPreferences } from '$lib/shared/types';
	import {
		NotificationMethodsSection,
		NotificationPreferenceSections,
		NotificationSignInNotice,
		NotificationTelegramSection,
		applyNotificationPreferencesSync,
		createNotificationPreferences,
		pushSubscriptionErrorMessage,
		resolvePushUnavailableMessage
	} from './parts';

	interface Props {
		preferences: NotificationPreferences | null;
		pushPublicKey: string | null;
		pushConfigured: boolean;
		pushSubscriptionCount: number;
		telegramLinked: boolean;
		telegramConfigured: boolean;
		isSignedIn: boolean;
	}

	let {
		preferences,
		pushPublicKey,
		pushConfigured,
		pushSubscriptionCount,
		telegramLinked,
		telegramConfigured,
		isSignedIn
	}: Props = $props();

	let pref = $state<NotificationPreferences>(
		untrack(() => createNotificationPreferences(preferences))
	);
	let pushSupported = $state(false);
	let permission = $state<PushPermissionState>('unsupported');
	let currentDeviceSubscribed = $state(false);
	let pushQuiet = $state(false);
	let checkingPush = $state(true);
	let saving = $state<string | null>(null);
	let errorMessage = $state('');
	const subscriptionCount = $derived(pushSubscriptionCount);

	const pushUnavailableMessage = $derived(
		resolvePushUnavailableMessage({
			pushSupported,
			pushConfigured,
			pushPublicKey,
			permission
		})
	);

	onMount(async () => {
		pushSupported = isPushSupported();
		permission = getPushPermission();
		if (!pushSupported) {
			checkingPush = false;
			return;
		}
		const subscription = await getCurrentPushSubscription();
		currentDeviceSubscribed = Boolean(subscription);
		if (subscription) {
			const state = await syncPushSubscriptionWithServer();
			if (state) pushQuiet = state.quiet;
		}
		permission = getPushPermission();
		checkingPush = false;
	});

	onMount(() => {
		const onSynced = (event: Event) => {
			const detail = (event as CustomEvent<unknown>).detail;
			pref = applyNotificationPreferencesSync(pref, detail);
		};
		window.addEventListener('hedgehog:notification-preferences-synced', onSynced);
		return () => window.removeEventListener('hedgehog:notification-preferences-synced', onSynced);
	});

	async function handlePushToggle(next: boolean) {
		if (checkingPush || saving) return;
		errorMessage = '';
		if (!next) {
			saving = 'push';
			try {
				await unsubscribePushOnThisDevice();
				currentDeviceSubscribed = false;
				permission = getPushPermission();
				await invalidateAll();
			} catch {
				errorMessage = 'Не удалось отключить push-уведомления на этом устройстве.';
			} finally {
				saving = null;
			}
			return;
		}
		if (!pushSupported) {
			errorMessage = pushUnavailableMessage ?? 'Push-уведомления недоступны.';
			return;
		}
		if (!pushConfigured || !pushPublicKey) {
			errorMessage = pushUnavailableMessage ?? 'Push-уведомления пока не настроены на сервере.';
			return;
		}
		saving = 'push';
		try {
			const result = await subscribePushOnThisDevice(pushPublicKey, pushQuiet);
			permission = getPushPermission();
			currentDeviceSubscribed = Boolean(result.subscription);
			pushQuiet = result.quiet;
			await invalidateAll();
		} catch (error) {
			const code = error instanceof Error ? error.message : '';
			errorMessage = pushSubscriptionErrorMessage(code);
		} finally {
			saving = null;
		}
	}

	async function toggleSimple(key: NotificationPreferenceFieldKey, next: boolean) {
		if (saving) return;
		const previous = pref[key];
		pref = { ...pref, [key]: next };
		saving = key;
		errorMessage = '';
		try {
			const queued = await enqueuePreferencesUpdate(
				{ [key]: next, updatedAt: Date.now() },
				{ immediate: true }
			);
			if (!queued) throw new Error('preferences-queue-failed');
		} catch {
			pref = { ...pref, [key]: previous };
			errorMessage = 'Не удалось сохранить настройки уведомлений. Попробуйте ещё раз.';
		} finally {
			saving = null;
		}
	}

	async function togglePushQuiet(next: boolean) {
		if (saving) return;
		const previous = pushQuiet;
		pushQuiet = next;
		saving = 'pushQuiet';
		errorMessage = '';
		try {
			const state = await syncPushSubscriptionWithServer(next);
			if (!state) throw new Error('push-sync-failed');
			pushQuiet = state.quiet;
		} catch {
			pushQuiet = previous;
			errorMessage = 'Не удалось сохранить настройки push-уведомлений на этом устройстве.';
		} finally {
			saving = null;
		}
	}
</script>

{#if !isSignedIn}
	<NotificationSignInNotice />
{:else}
	<div class="space-y-4">
		<NotificationMethodsSection
			{checkingPush}
			{pushUnavailableMessage}
			{currentDeviceSubscribed}
			{subscriptionCount}
			{pushSupported}
			{pushQuiet}
			{saving}
			onPushToggle={(next) => void handlePushToggle(next)}
			onPushQuietToggle={(next) => void togglePushQuiet(next)}
		/>
		<NotificationTelegramSection
			{telegramLinked}
			{telegramConfigured}
			preferences={pref}
			{saving}
			onToggle={toggleSimple}
		/>
		<NotificationPreferenceSections preferences={pref} {saving} onToggle={toggleSimple} />

		{#if errorMessage}
			<p
				class="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
				role="alert"
			>
				{errorMessage}
			</p>
		{/if}
	</div>
{/if}
