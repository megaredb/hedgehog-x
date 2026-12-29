<script lang="ts">
	import { Smartphone, VolumeX } from '@lucide/svelte';
	import NotificationSection from './NotificationSection.svelte';
	import NotificationToggleRow from './NotificationToggleRow.svelte';
	import { resolvePushStatusText } from './notificationPreferences';

	interface Props {
		checkingPush: boolean;
		pushUnavailableMessage: string | null;
		currentDeviceSubscribed: boolean;
		subscriptionCount: number;
		pushSupported: boolean;
		pushQuiet: boolean;
		saving: string | null;
		onPushToggle: (next: boolean) => void;
		onPushQuietToggle: (next: boolean) => void;
	}

	let {
		checkingPush,
		pushUnavailableMessage,
		currentDeviceSubscribed,
		subscriptionCount,
		pushSupported,
		pushQuiet,
		saving,
		onPushToggle,
		onPushQuietToggle
	}: Props = $props();

	const pushStatusText = $derived(
		resolvePushStatusText({
			checkingPush,
			pushUnavailableMessage,
			pushEnabledOnThisDevice: currentDeviceSubscribed,
			subscriptionCount
		})
	);
	const pushDisabled = $derived(
		checkingPush ||
			saving === 'push' ||
			!pushSupported ||
			(Boolean(pushUnavailableMessage) && !currentDeviceSubscribed)
	);
</script>

<NotificationSection
	title="Способы получения уведомлений"
	description="Push-уведомления приходят, даже когда сайт закрыт. Внутри сайта уведомления всегда доступны в колокольчике."
>
	<div class="divide-y divide-border/50">
		<NotificationToggleRow
			id="settings-push-enabled"
			label="Push-уведомления"
			description={pushStatusText}
			icon={Smartphone}
			tone="primary"
			checked={currentDeviceSubscribed}
			disabled={pushDisabled}
			ariaLabel="Push-уведомления"
			onCheckedChange={onPushToggle}
		/>
		<NotificationToggleRow
			id="settings-push-quiet"
			label="Тихая доставка push-уведомлений"
			description="Без звука и вибрации — уведомление появится только на экране. Работает на устройствах, где браузер поддерживает тихие уведомления."
			icon={VolumeX}
			tone="muted"
			checked={pushQuiet}
			disabled={!pushSupported || saving === 'pushQuiet' || !currentDeviceSubscribed}
			ariaLabel="Тихая доставка push-уведомлений"
			onCheckedChange={onPushQuietToggle}
		/>
	</div>
	<p
		class="border-t border-border/50 px-5 py-3 text-xs leading-relaxed text-muted-foreground sm:px-6"
	>
		В обычной вкладке Safari показывается системная иконка браузера — это ограничение macOS. Иконка
		HEDGEHOG.INC появится, если установить сайт как веб-приложение («Добавить в Dock» на Mac или «На
		экран „Домой“» на iPhone) и включить уведомления уже в нём.
	</p>
</NotificationSection>
