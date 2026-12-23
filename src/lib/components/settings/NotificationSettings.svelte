<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import {
		Bell,
		Clock,
		Radio,
		Smartphone,
		Users,
		VolumeX,
		Wallet,
		Settings2
	} from '@lucide/svelte';
	import { Switch } from '$lib/components/ui/switch';
	import { Button } from '$lib/components/ui/button';
	import {
		getCurrentPushSubscription,
		getPushPermission,
		isPushSupported,
		subscribePushOnThisDevice,
		syncPushSubscriptionWithServer,
		unsubscribePushOnThisDevice,
		type PushPermissionState
	} from '$lib/client/push-notifications';
	import { enqueuePreferencesUpdate } from '$lib/client/services/preferencesSync';
	import {
		NOTIFICATION_PREFERENCE_FIELD_KEYS,
		type NotificationPreferenceFieldKey
	} from '$lib/settings/preferences';
	import TelegramIcon from '$lib/components/ui/brand-icons/TelegramIcon.svelte';
	import type { NotificationPreferences } from '$lib/server/notifications';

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
		untrack(() => ({
			chapterNotifications: true,
			paymentNotifications: true,
			systemNotifications: true,
			proposalNotifications: true,
			broadcastOfficialNotifications: true,
			broadcastCommunityNotifications: true,
			telegramNotifications: false,
			telegramQuiet: false,
			...(preferences ?? {})
		}))
	);
	let pushSupported = $state(false);
	let permission = $state<PushPermissionState>('unsupported');
	let currentDeviceSubscribed = $state(false);
	let pushQuiet = $state(false);
	let checkingPush = $state(true);
	let saving = $state<string | null>(null);
	let errorMessage = $state('');
	const subscriptionCount = $derived(pushSubscriptionCount);

	const pushEnabledOnThisDevice = $derived(currentDeviceSubscribed);
	const pushUnavailableMessage = $derived.by(() => {
		if (!pushSupported) {
			return 'Этот браузер не поддерживает push-уведомления. На iPhone установите сайт на экран «Домой».';
		}
		if (!pushConfigured || !pushPublicKey) return 'Push-уведомления пока не настроены на сервере.';
		if (permission === 'denied')
			return 'Уведомления запрещены в настройках браузера для этого сайта.';
		return null;
	});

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
			const detail = (event as CustomEvent<Partial<NotificationPreferences>>).detail;
			if (!detail || typeof detail !== 'object') return;
			const next = { ...pref };
			for (const key of NOTIFICATION_PREFERENCE_FIELD_KEYS) {
				const value = detail[key];
				if (typeof value === 'boolean') next[key] = value;
			}
			pref = next;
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
			if (code === 'push-denied') {
				errorMessage = 'Уведомления запрещены в настройках браузера для этого сайта.';
			} else if (code === 'push-dismissed') {
				errorMessage = 'Разрешение на уведомления не выдано.';
			} else {
				errorMessage = 'Не удалось включить push-уведомления на этом устройстве.';
			}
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
	<section class="rounded-2xl border border-border/60 bg-card/60 p-5 sm:p-6">
		<div class="flex items-start gap-3">
			<div
				class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
			>
				<Bell class="h-5 w-5" />
			</div>
			<div>
				<h2 class="text-base font-semibold">Уведомления</h2>
				<p class="mt-1 text-sm text-muted-foreground">
					Войдите в аккаунт, чтобы настроить push-уведомления и сообщения о новых главах.
				</p>
				<Button href="/auth?from=%2Fsettings%3Fsection%3Dnotifications" class="mt-4" size="sm">
					Войти
				</Button>
			</div>
		</div>
	</section>
{:else}
	<div class="space-y-4">
		<section class="overflow-hidden rounded-2xl border border-border/60 bg-card/60">
			<div class="border-b border-border/50 px-5 py-4 sm:px-6">
				<h2 class="text-base font-semibold">Способы получения уведомлений</h2>
				<p class="mt-1 text-xs text-muted-foreground">
					Push-уведомления приходят, даже когда сайт закрыт. Внутри сайта уведомления всегда
					доступны в колокольчике.
				</p>
			</div>
			<div class="divide-y divide-border/50">
				<div class="flex items-start justify-between gap-4 px-5 py-4 sm:px-6">
					<div class="flex min-w-0 items-start gap-3">
						<div
							class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
						>
							<Smartphone class="h-4 w-4" />
						</div>
						<div class="min-w-0">
							<label for="settings-push-enabled" class="text-sm font-medium">Push-уведомления</label
							>
							<p class="mt-0.5 text-xs leading-relaxed text-muted-foreground">
								{#if checkingPush}
									Проверяем поддержку на этом устройстве…
								{:else if pushUnavailableMessage}
									{pushUnavailableMessage}
								{:else if pushEnabledOnThisDevice}
									Push-уведомления включены на этом устройстве{subscriptionCount > 0
										? ' · устройств: ' + subscriptionCount
										: ''}.
								{:else}
									Уведомления на это устройство, даже когда вкладка закрыта.
								{/if}
							</p>
						</div>
					</div>
					<Switch
						id="settings-push-enabled"
						checked={pushEnabledOnThisDevice}
						disabled={checkingPush ||
							saving === 'push' ||
							!pushSupported ||
							(Boolean(pushUnavailableMessage) && !currentDeviceSubscribed)}
						onCheckedChange={(checked) => void handlePushToggle(checked)}
						aria-label="Push-уведомления"
					/>
				</div>
				<div class="flex items-start justify-between gap-4 px-5 py-4 sm:px-6">
					<div class="flex min-w-0 items-start gap-3">
						<div
							class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted/70 text-muted-foreground"
						>
							<VolumeX class="h-4 w-4" />
						</div>
						<div class="min-w-0">
							<label for="settings-push-quiet" class="text-sm font-medium"
								>Тихая доставка push-уведомлений</label
							>
							<p class="mt-0.5 text-xs leading-relaxed text-muted-foreground">
								Без звука и вибрации — уведомление появится только на экране. Работает на
								устройствах, где браузер поддерживает тихие уведомления.
							</p>
						</div>
					</div>
					<Switch
						id="settings-push-quiet"
						checked={pushQuiet}
						disabled={!pushSupported || saving === 'pushQuiet' || !currentDeviceSubscribed}
						onCheckedChange={(checked) => void togglePushQuiet(checked)}
						aria-label="Тихая доставка push-уведомлений"
					/>
				</div>
			</div>
			<p
				class="border-t border-border/50 px-5 py-3 text-xs leading-relaxed text-muted-foreground sm:px-6"
			>
				В обычной вкладке Safari показывается системная иконка браузера — это ограничение macOS.
				Иконка HEDGEHOG.INC появится, если установить сайт как веб-приложение («Добавить в Dock» на
				Mac или «На экран „Домой“» на iPhone) и включить уведомления уже в нём.
			</p>
		</section>

		<section class="overflow-hidden rounded-2xl border border-border/60 bg-card/60">
			<div class="border-b border-border/50 px-5 py-4 sm:px-6">
				<h2 class="text-base font-semibold">Telegram</h2>
			</div>
			<div class="divide-y divide-border/50">
				<div class="flex items-start justify-between gap-4 px-5 py-4 sm:px-6">
					<div class="flex min-w-0 items-start gap-3">
						<div
							class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-500"
						>
							<TelegramIcon size={20} />
						</div>
						<div class="min-w-0">
							<label for="settings-telegram-notifications" class="text-sm font-medium"
								>Уведомления в Telegram</label
							>
							<p class="mt-0.5 text-xs leading-relaxed text-muted-foreground">
								{#if !telegramLinked}
									Telegram не привязан. Войдите через Telegram, чтобы получать уведомления бота в
									личных сообщениях.
								{:else if !telegramConfigured}
									Бот для уведомлений пока не настроен.
								{:else}
									Дублировать уведомления с сайта в личные сообщения бота. Если Telegram ещё не
									писал вам, отправьте боту /start.
								{/if}
							</p>
						</div>
					</div>
					<Switch
						id="settings-telegram-notifications"
						checked={pref.telegramNotifications}
						disabled={!telegramLinked || !telegramConfigured || saving === 'telegramNotifications'}
						onCheckedChange={(checked) => void toggleSimple('telegramNotifications', checked)}
						aria-label="Уведомления в Telegram"
					/>
				</div>
				<div class="flex items-start justify-between gap-4 px-5 py-4 sm:px-6">
					<div class="flex min-w-0 items-start gap-3">
						<div
							class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted/70 text-muted-foreground"
						>
							<VolumeX class="h-4 w-4" />
						</div>
						<div class="min-w-0">
							<label for="settings-telegram-quiet" class="text-sm font-medium"
								>Тихая доставка в Telegram</label
							>
							<p class="mt-0.5 text-xs leading-relaxed text-muted-foreground">
								Отправлять сообщения бота без звука и всплывающего уведомления.
							</p>
						</div>
					</div>
					<Switch
						id="settings-telegram-quiet"
						checked={pref.telegramQuiet}
						disabled={saving === 'telegramQuiet' || !pref.telegramNotifications}
						onCheckedChange={(checked) => void toggleSimple('telegramQuiet', checked)}
						aria-label="Тихая доставка в Telegram"
					/>
				</div>
			</div>
		</section>

		<section class="overflow-hidden rounded-2xl border border-border/60 bg-card/60">
			<div class="border-b border-border/50 px-5 py-4 sm:px-6">
				<h2 class="text-base font-semibold">Новые главы</h2>
			</div>
			<div class="flex items-start justify-between gap-4 px-5 py-4 sm:px-6">
				<div class="flex min-w-0 items-start gap-3">
					<div
						class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
					>
						<Bell class="h-4 w-4" />
					</div>
					<div class="min-w-0">
						<label for="settings-chapter-notifications" class="text-sm font-medium"
							>Уведомления о новых главах</label
						>
						<p class="mt-0.5 text-xs leading-relaxed text-muted-foreground">
							Сообщать, когда в библиотеке появляется опубликованная глава.
						</p>
					</div>
				</div>
				<Switch
					id="settings-chapter-notifications"
					checked={pref.chapterNotifications}
					disabled={saving === 'chapterNotifications'}
					onCheckedChange={(checked) => void toggleSimple('chapterNotifications', checked)}
					aria-label="Уведомления о новых главах"
				/>
			</div>
		</section>

		<section class="overflow-hidden rounded-2xl border border-border/60 bg-card/60">
			<div class="border-b border-border/50 px-5 py-4 sm:px-6">
				<h2 class="text-base font-semibold">События</h2>
			</div>
			<div class="divide-y divide-border/50">
				<div class="flex items-start justify-between gap-4 px-5 py-4 sm:px-6">
					<div class="flex min-w-0 items-start gap-3">
						<div
							class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
						>
							<Clock class="h-4 w-4" />
						</div>
						<div class="min-w-0">
							<label for="settings-proposal-notifications" class="text-sm font-medium"
								>Мои предложения</label
							>
							<p class="mt-0.5 text-xs leading-relaxed text-muted-foreground">
								Когда предложенный вами таймкод принимают или отклоняют.
							</p>
						</div>
					</div>
					<Switch
						id="settings-proposal-notifications"
						checked={pref.proposalNotifications}
						disabled={saving === 'proposalNotifications'}
						onCheckedChange={(checked) => void toggleSimple('proposalNotifications', checked)}
						aria-label="Уведомления о моих предложениях"
					/>
				</div>
				<div class="flex items-start justify-between gap-4 px-5 py-4 sm:px-6">
					<div class="flex min-w-0 items-start gap-3">
						<div
							class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 text-rose-500"
						>
							<Radio class="h-4 w-4" />
						</div>
						<div class="min-w-0">
							<label for="settings-broadcast-official-notifications" class="text-sm font-medium"
								>Официальные трансляции</label
							>
							<p class="mt-0.5 text-xs leading-relaxed text-muted-foreground">
								Старт официальных трансляций HEDGEHOG.INC.
							</p>
						</div>
					</div>
					<Switch
						id="settings-broadcast-official-notifications"
						checked={pref.broadcastOfficialNotifications}
						disabled={saving === 'broadcastOfficialNotifications'}
						onCheckedChange={(checked) =>
							void toggleSimple('broadcastOfficialNotifications', checked)}
						aria-label="Уведомления об официальных трансляциях"
					/>
				</div>
				<div class="flex items-start justify-between gap-4 px-5 py-4 sm:px-6">
					<div class="flex min-w-0 items-start gap-3">
						<div
							class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-400"
						>
							<Users class="h-4 w-4" />
						</div>
						<div class="min-w-0">
							<label for="settings-broadcast-community-notifications" class="text-sm font-medium"
								>Трансляции сообщества</label
							>
							<p class="mt-0.5 text-xs leading-relaxed text-muted-foreground">
								Старт трансляций, которые ведут пользователи сообщества.
							</p>
						</div>
					</div>
					<Switch
						id="settings-broadcast-community-notifications"
						checked={pref.broadcastCommunityNotifications}
						disabled={saving === 'broadcastCommunityNotifications'}
						onCheckedChange={(checked) =>
							void toggleSimple('broadcastCommunityNotifications', checked)}
						aria-label="Уведомления о трансляциях сообщества"
					/>
				</div>
			</div>
		</section>

		<section class="overflow-hidden rounded-2xl border border-border/60 bg-card/60">
			<div class="border-b border-border/50 px-5 py-4 sm:px-6">
				<h2 class="text-base font-semibold">Важное</h2>
			</div>
			<div class="divide-y divide-border/50">
				<div class="flex items-start justify-between gap-4 px-5 py-4 sm:px-6">
					<div class="flex min-w-0 items-start gap-3">
						<div
							class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500"
						>
							<Wallet class="h-4 w-4" />
						</div>
						<div class="min-w-0">
							<label for="settings-payment-notifications" class="text-sm font-medium">Платежи</label
							>
							<p class="mt-0.5 text-xs leading-relaxed text-muted-foreground">
								Продление подписки, списания и другие события подписки.
							</p>
						</div>
					</div>
					<Switch
						id="settings-payment-notifications"
						checked={pref.paymentNotifications}
						disabled={saving === 'paymentNotifications'}
						onCheckedChange={(checked) => void toggleSimple('paymentNotifications', checked)}
						aria-label="Уведомления о платежах"
					/>
				</div>
				<div class="flex items-start justify-between gap-4 px-5 py-4 sm:px-6">
					<div class="flex min-w-0 items-start gap-3">
						<div
							class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
						>
							<Settings2 class="h-4 w-4" />
						</div>
						<div class="min-w-0">
							<label for="settings-system-notifications" class="text-sm font-medium"
								>Системное</label
							>
							<p class="mt-0.5 text-xs leading-relaxed text-muted-foreground">
								Обновления сервиса, важные сообщения и технические работы.
							</p>
						</div>
					</div>
					<Switch
						id="settings-system-notifications"
						checked={pref.systemNotifications}
						disabled={saving === 'systemNotifications'}
						onCheckedChange={(checked) => void toggleSimple('systemNotifications', checked)}
						aria-label="Системные уведомления"
					/>
				</div>
			</div>
		</section>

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
