<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { SubmitFunction } from '@sveltejs/kit';
	import {
		isNotificationAudience,
		NOTIFICATION_AUDIENCES,
		notificationAudienceLabel,
		notificationKindLabel,
		type ImportantNotificationExample,
		type NotificationAudience
	} from '$lib/entities/notification';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { Label } from '$lib/shared/ui/label';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { RecipientSelect } from '$lib/shared/ui/select-field';
	import { Bell, Settings2, Wallet } from '@lucide/svelte';
	import type { AdminNotificationsPageData } from '$lib/server/admin-notifications-page';
	import type {
		NotificationAudienceCounts,
		NotificationUserOption
	} from '$lib/server/notifications';
	import {
		notificationAudienceCount,
		notificationExampleRecipientInfo,
		notificationExampleSummary
	} from './notifications';
	import NotificationExampleCard from './NotificationExampleCard.svelte';
	import NotificationExampleSend from './NotificationExampleSend.svelte';

	let {
		examples,
		latestChapter,
		users,
		audienceCounts
	}: {
		examples: ImportantNotificationExample[];
		latestChapter: AdminNotificationsPageData['latestChapter'];
		users: NotificationUserOption[];
		audienceCounts: NotificationAudienceCounts;
	} = $props();

	// Examples default to the current admin only: one accidental click must
	// never message every user. Broadcast audiences always go through a confirm.
	let exampleTarget = $state<NotificationAudience | 'specific'>('self');
	let exampleUserId = $state('');
	const exampleTargetReady = $derived(exampleTarget !== 'specific' || Boolean(exampleUserId));
	let exampleConfirmOpen = $state(false);
	let exampleSending = $state(false);
	let exampleCooldown = $state(false);
	let cooldownTimer: ReturnType<typeof setTimeout> | undefined;
	type PendingExample = {
		form: HTMLFormElement;
		title: string;
		body: string;
		recipientCount: number;
		recipientLabel: string;
	};
	let pendingExample = $state<PendingExample | null>(null);
	onDestroy(() => clearTimeout(cooldownTimer));

	function audienceCount(audience: NotificationAudience): number {
		return notificationAudienceCount(audience, audienceCounts);
	}

	const audienceOptions = $derived([
		...NOTIFICATION_AUDIENCES.map((audience) => ({
			value: audience,
			label: `${notificationAudienceLabel(audience)} (${audienceCount(audience)})`
		})),
		{ value: 'specific', label: 'Конкретному пользователю' }
	]);

	const exampleUserOptions = $derived([
		{ value: '', label: 'Выберите пользователя', disabled: true },
		...users.map((option) => ({ value: option.id, label: `${option.name} · ${option.email}` }))
	]);

	function exampleSummary(key: string): { title: string; body: string } {
		return notificationExampleSummary(examples, latestChapter, key);
	}

	function exampleRecipientInfo(): { count: number; label: string } {
		return notificationExampleRecipientInfo(exampleTarget, exampleUserId, users, audienceCounts);
	}

	function startExampleCooldown() {
		exampleCooldown = true;
		clearTimeout(cooldownTimer);
		cooldownTimer = setTimeout(() => {
			exampleCooldown = false;
		}, 4000);
	}

	function confirmExampleSend() {
		const pending = pendingExample;
		exampleConfirmOpen = false;
		pendingExample = null;
		if (!pending) return;
		pending.form.dataset.exampleConfirmed = '1';
		pending.form.requestSubmit();
	}

	const exampleEnhance: SubmitFunction = ({ formElement, formData, cancel }) => {
		if (!formElement.dataset.exampleConfirmed) {
			const target = String(formData.get('target') ?? '');
			if (target !== 'self') {
				cancel();
				const summary = exampleSummary(String(formData.get('exampleKey') ?? ''));
				const recipients = exampleRecipientInfo();
				pendingExample = {
					form: formElement,
					title: summary.title,
					body: summary.body,
					recipientCount: recipients.count,
					recipientLabel: recipients.label
				};
				exampleConfirmOpen = true;
				return;
			}
		} else {
			delete formElement.dataset.exampleConfirmed;
		}
		if (exampleCooldown) {
			cancel();
			return;
		}
		exampleSending = true;
		return async ({ result, update }) => {
			try {
				await update({ reset: false });
			} finally {
				exampleSending = false;
			}
			if (result.type === 'success') startExampleCooldown();
		};
	};
</script>

<section class="space-y-3">
	<div>
		<h2 class="text-lg font-semibold">Примеры уведомлений</h2>
		<p class="text-xs text-muted-foreground">
			Выберите получателей ниже. По умолчанию пример уходит только вам. Отправка другим получателям
			— после подтверждения с числом получателей и текстом примера. После отправки кнопки ненадолго
			блокируются. Учитываются настройки категории у получателя.
		</p>
	</div>
	<Card>
		<CardContent class="grid gap-3 p-4 sm:grid-cols-2 lg:max-w-2xl">
			<div>
				<Label for="admin-example-target" class="text-xs">Кому отправить пример</Label>
				<RecipientSelect
					width="full"
					id="admin-example-target"
					value={exampleTarget}
					options={audienceOptions}
					onValueChange={(value) => {
						if (value === 'specific' || isNotificationAudience(value)) exampleTarget = value;
					}}
				/>
			</div>
			{#if exampleTarget === 'specific'}
				<div>
					<Label for="admin-example-user" class="text-xs">Пользователь</Label>
					<RecipientSelect
						width="full"
						id="admin-example-user"
						value={exampleUserId}
						options={exampleUserOptions}
						onValueChange={(value) => (exampleUserId = value)}
					/>
				</div>
			{/if}
		</CardContent>
	</Card>
	<div class="grid gap-3 lg:grid-cols-3">
		<NotificationExampleCard title="Обновления" icon={Bell}>
			{#if latestChapter}
				<NotificationExampleSend
					exampleKey="update"
					title={latestChapter.title}
					body="{latestChapter.bookTitle} · {latestChapter.volumeTitle}"
					target={exampleTarget}
					userId={exampleUserId}
					disabled={!exampleTargetReady || exampleSending || exampleCooldown}
					enhance={exampleEnhance}
				/>
			{:else}
				<p class="text-xs text-muted-foreground">Нет опубликованных глав для примера.</p>
			{/if}
		</NotificationExampleCard>

		{#each ['system', 'payment'] as const as kind (kind)}
			<NotificationExampleCard
				title={notificationKindLabel(kind)}
				icon={kind === 'payment' ? Wallet : Settings2}
				iconClass={kind === 'payment' ? 'text-warning-500' : 'text-primary'}
			>
				{#each examples.filter((example) => example.kind === kind) as example (example.key)}
					<NotificationExampleSend
						exampleKey={example.key}
						title={example.title}
						body={example.body}
						target={exampleTarget}
						userId={exampleUserId}
						disabled={!exampleTargetReady || exampleSending || exampleCooldown}
						enhance={exampleEnhance}
					/>
				{/each}
			</NotificationExampleCard>
		{/each}
	</div>
	<p class="text-xs text-muted-foreground" aria-live="polite">
		{#if exampleCooldown}
			Пример отправлен. Повторная отправка будет доступна через несколько секунд.
		{:else if exampleTarget === 'self'}
			Сейчас выбран получатель «Только мне» — отправка не затронет других пользователей.
		{:else}
			Отправка выбранной аудитории потребует подтверждения.
		{/if}
	</p>
</section>

<ConfirmModal
	bind:open={exampleConfirmOpen}
	title="Отправить пример уведомления?"
	confirmLabel={pendingExample && pendingExample.recipientCount > 0
		? `Отправить получателям: ${pendingExample.recipientCount}`
		: 'Отправить'}
	onConfirm={confirmExampleSend}
	onCancel={() => {
		exampleConfirmOpen = false;
		pendingExample = null;
	}}
>
	{#if pendingExample}
		<div class="space-y-3 text-sm">
			<p>
				Аудитория: <strong>{pendingExample.recipientLabel}</strong> · получателей:
				<strong>{pendingExample.recipientCount}</strong>
			</p>
			<div class="rounded-lg border border-border/60 bg-muted/30 p-3">
				<p class="text-xs font-semibold">{pendingExample.title}</p>
				{#if pendingExample.body}
					<p class="mt-1 text-xs break-words text-muted-foreground">{pendingExample.body}</p>
				{/if}
			</div>
			<p class="text-xs text-muted-foreground">
				Это реальная отправка: уведомления появятся у получателей, и отменить её после подтверждения
				нельзя.
			</p>
		</div>
	{/if}
</ConfirmModal>
