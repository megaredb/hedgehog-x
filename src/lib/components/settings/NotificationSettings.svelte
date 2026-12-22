<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { Bell, Smartphone, VolumeX, Wallet, Settings2 } from '@lucide/svelte';
	import { Switch } from '$lib/components/ui/switch';
	import { Button } from '$lib/components/ui/button';
	import {
		getCurrentPushSubscription,
		getPushPermission,
		isPushSupported,
		subscribePushOnThisDevice,
		syncPushSubscriptionWithServer,
		type PushPermissionState
	} from '$lib/client/push-notifications';
	import type { NotificationPreferences } from '$lib/server/notifications';

	interface Props {
		preferences: NotificationPreferences | null;
		pushPublicKey: string | null;
		pushConfigured: boolean;
		pushSubscriptionCount: number;
		isSignedIn: boolean;
	}

	let { preferences, pushPublicKey, pushConfigured, pushSubscriptionCount, isSignedIn }: Props =
		$props();

	let pref = $state<NotificationPreferences>(
		untrack(() => ({
			chapterNotifications: true,
			paymentNotifications: true,
			systemNotifications: true,
			pushNotifications: true,
			pushQuiet: false,
			...(preferences ?? {})
		}))
	);
	let pushSupported = $state(false);
	let permission = $state<PushPermissionState>('unsupported');
	let currentDeviceSubscribed = $state(false);
	let checkingPush = $state(true);
	let saving = $state<string | null>(null);
	let errorMessage = $state('');
	let subscriptionCount = $state(untrack(() => pushSubscriptionCount));

	const pushEnabledOnThisDevice = $derived(pref.pushNotifications && currentDeviceSubscribed);
	const pushUnavailableMessage = $derived.by(() => {
		if (!pushSupported) {
			return 'Этот браузер не поддерживает Web Push. На iPhone установите сайт на экран «Домой».';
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
		if (subscription && pref.pushNotifications) await syncPushSubscriptionWithServer();
		permission = getPushPermission();
		checkingPush = false;
	});

	async function persist(patch: Partial<NotificationPreferences>, key: string): Promise<boolean> {
		if (saving && saving !== key) return false;
		const previous = { ...pref };
		pref = { ...pref, ...patch };
		saving = key;
		errorMessage = '';
		try {
			const response = await fetch('/api/notifications/settings', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(patch)
			});
			if (!response.ok) throw new Error('save-failed');
			return true;
		} catch {
			pref = previous;
			errorMessage = 'Не удалось сохранить настройки уведомлений. Попробуйте ещё раз.';
			return false;
		} finally {
			saving = null;
		}
	}

	async function handlePushToggle(next: boolean) {
		if (checkingPush || saving) return;
		errorMessage = '';
		if (!next) {
			await persist({ pushNotifications: false }, 'push');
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
			const wasSubscribed = currentDeviceSubscribed;
			const subscription = await subscribePushOnThisDevice(pushPublicKey);
			permission = getPushPermission();
			currentDeviceSubscribed = Boolean(subscription);
			if (!wasSubscribed) subscriptionCount += 1;
			await persist({ pushNotifications: true }, 'push');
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

	async function toggleSimple(
		key: 'chapterNotifications' | 'paymentNotifications' | 'systemNotifications' | 'pushQuiet',
		next: boolean
	) {
		if (saving) return;
		if (key === 'pushQuiet' && !pushSupported) return;
		await persist({ [key]: next }, key);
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
					Push приходят, даже когда сайт закрыт. Внутри сайта уведомления всегда доступны в
					колокольчике.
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
									Push включены на этом устройстве{subscriptionCount > 0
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
								устройствах, где браузер поддерживает silent-уведомления.
							</p>
						</div>
					</div>
					<Switch
						id="settings-push-quiet"
						checked={pref.pushQuiet}
						disabled={!pushSupported || saving === 'pushQuiet' || !pref.pushNotifications}
						onCheckedChange={(checked) => void toggleSimple('pushQuiet', checked)}
						aria-label="Тихая доставка push-уведомлений"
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
								Продление Premium, списания и другие события подписки.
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
