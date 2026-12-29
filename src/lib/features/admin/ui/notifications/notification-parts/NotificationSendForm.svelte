<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import {
		isNotificationAudience,
		NOTIFICATION_AUDIENCES,
		notificationAudienceLabel,
		type NotificationAudience
	} from '$lib/entities/notification';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { RecipientSelect, SettingSelect } from '$lib/shared/ui/select-field';
	import { Send } from '@lucide/svelte';
	import type {
		NotificationAudienceCounts,
		NotificationUserOption
	} from '$lib/server/notifications';
	import { notificationAudienceCount } from './notifications';

	let {
		audienceCounts,
		users,
		selectedUserId
	}: {
		audienceCounts: NotificationAudienceCounts;
		users: NotificationUserOption[];
		selectedUserId: string | null;
	} = $props();

	let target = $state<NotificationAudience | 'specific'>(
		untrack(() => (selectedUserId ? 'specific' : 'all'))
	);
	let targetUserId = $state(untrack(() => selectedUserId ?? ''));
	let lastPreselectedUserId: string | null = null;
	let sendingImportant = $state(false);
	let kind = $state('system');

	$effect(() => {
		const selected = selectedUserId;
		if (selected && selected !== lastPreselectedUserId) {
			lastPreselectedUserId = selected;
			target = 'specific';
			targetUserId = selected;
		}
	});

	function audienceCount(audience: NotificationAudience): number {
		return notificationAudienceCount(audience, audienceCounts);
	}

	const kindOptions = [
		{ value: 'system', label: 'Системное' },
		{ value: 'payment', label: 'Платежи' }
	];

	const audienceOptions = $derived([
		...NOTIFICATION_AUDIENCES.map((audience) => ({
			value: audience,
			label: `${notificationAudienceLabel(audience)} (${audienceCount(audience)})`
		})),
		{ value: 'specific', label: 'Конкретному пользователю' }
	]);

	const userOptions = $derived([
		{ value: '', label: 'Выберите пользователя', disabled: true },
		...users.map((option) => ({ value: option.id, label: `${option.name} · ${option.email}` }))
	]);
</script>

<Card>
	<CardHeader>
		<CardTitle class="flex items-center gap-2 text-base">
			<Send class="h-4 w-4" /> Отправить важное уведомление
		</CardTitle>
		<CardDescription>
			Пользователи увидят его во вкладке «Важное» — «Платежи» или «Системное».
		</CardDescription>
	</CardHeader>
	<CardContent>
		<form
			method="POST"
			action="?/sendImportant"
			use:enhance={() => {
				sendingImportant = true;
				return async ({ update }) => {
					try {
						// Keep target/user/title/body after a successful send (no reload and
						// no silent reset to the first/«all» target after a specific send).
						await update({ reset: false });
					} finally {
						sendingImportant = false;
					}
				};
			}}
			class="grid gap-3 sm:grid-cols-2 lg:grid-cols-[160px_170px_minmax(0,1fr)]"
		>
			<div>
				<Label for="admin-notification-kind" class="text-xs">Категория</Label>
				<SettingSelect
					width="full"
					id="admin-notification-kind"
					name="kind"
					value={kind}
					options={kindOptions}
					onValueChange={(value) => (kind = value)}
				/>
			</div>
			<div>
				<Label for="admin-notification-target" class="text-xs">Кому</Label>
				<RecipientSelect
					width="full"
					id="admin-notification-target"
					name="target"
					value={target}
					options={audienceOptions}
					onValueChange={(value) => {
						if (value === 'specific' || isNotificationAudience(value)) target = value;
					}}
				/>
				{#if target === 'specific'}
					<Label for="admin-notification-user" class="mt-2 block text-[11px]">Пользователь</Label>
					<RecipientSelect
						width="full"
						id="admin-notification-user"
						name="userId"
						value={targetUserId}
						required
						options={userOptions}
						onValueChange={(value) => (targetUserId = value)}
					/>
				{/if}
			</div>
			<div class="sm:col-span-2 lg:col-span-1">
				<Label for="admin-notification-title" class="text-xs">Заголовок</Label>
				<Input
					id="admin-notification-title"
					name="title"
					class="mt-1"
					required
					maxlength={255}
					placeholder="Например: Подписка Premium успешно продлена"
				/>
			</div>
			<div class="sm:col-span-2 lg:col-span-3">
				<Label for="admin-notification-body" class="text-xs">Текст (необязательно)</Label>
				<textarea
					id="admin-notification-body"
					name="body"
					rows="2"
					maxlength="2000"
					class="mt-1 min-h-16 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
					placeholder="Короткое понятное уведомление для пользователя"></textarea>
			</div>
			<div class="sm:col-span-2 lg:col-span-2">
				<Label for="admin-notification-href" class="text-xs">Ссылка (необязательно)</Label>
				<Input
					id="admin-notification-href"
					name="href"
					class="mt-1"
					maxlength={1024}
					placeholder="/subscription или https://..."
				/>
			</div>
			<div class="flex items-end sm:col-span-2 lg:col-span-1 lg:justify-end">
				<Button type="submit" class="gap-2" loading={sendingImportant} disabled={sendingImportant}>
					<Send class="h-4 w-4" />
					{sendingImportant ? 'Отправляем…' : 'Отправить'}
				</Button>
			</div>
		</form>
	</CardContent>
</Card>
