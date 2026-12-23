<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { Bell, Send, Settings2, Sparkles, Trash2, Wallet } from '@lucide/svelte';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { notificationKindLabel } from '$lib/notifications/kinds';
	import {
		NOTIFICATION_AUDIENCES,
		notificationAudienceLabel,
		type NotificationAudience
	} from '$lib/notifications/audiences';
	import { formatLocalDateTime } from '$lib/utils/time';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let target = $state(untrack(() => (data.selectedUserId ? 'specific' : 'all')));
	let targetUserId = $state(untrack(() => data.selectedUserId ?? ''));
	let lastPreselectedUserId: string | null = null;
	let sendingImportant = $state(false);

	$effect(() => {
		const selected = data.selectedUserId;
		if (selected && selected !== lastPreselectedUserId) {
			lastPreselectedUserId = selected;
			target = 'specific';
			targetUserId = selected;
		}
	});

	function formatDate(value: string): string {
		return formatLocalDateTime(value, { timeZone: 'Europe/Moscow' });
	}

	function audienceCount(audience: NotificationAudience): number {
		if (audience === 'self') return 1;
		return data.audienceCounts[audience];
	}
</script>

<svelte:head>
	<title>Уведомления пользователям | Админ-панель</title>
</svelte:head>

<div class="space-y-5">
	<div class="flex flex-wrap items-start justify-between gap-3">
		<div>
			<h1 class="text-2xl font-bold tracking-tight">Уведомления пользователям</h1>
			<p class="mt-1 max-w-2xl text-sm text-muted-foreground">
				Уведомления «Обновления» создаются автоматически при публикации главы. Здесь можно
				отправлять важные уведомления «Платежи» и «Системное», а также примеры и удалять рассылки.
			</p>
		</div>
		<Button href="/notifications" variant="outline" size="sm">Мои уведомления →</Button>
	</div>

	<div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
		<Card
			><CardContent class="p-3">
				<p class="text-[11px] text-muted-foreground">Пользователей</p>
				<p class="mt-1 text-xl font-bold">{data.counts.users}</p>
			</CardContent></Card
		>
		<Card
			><CardContent class="p-3">
				<p class="text-[11px] text-muted-foreground">Всего уведомлений</p>
				<p class="mt-1 text-xl font-bold">{data.counts.notifications}</p>
			</CardContent></Card
		>
		<Card
			><CardContent class="p-3">
				<p class="text-[11px] text-muted-foreground">Непрочитанных</p>
				<p class="mt-1 text-xl font-bold">{data.counts.unread}</p>
			</CardContent></Card
		>
		<Card
			><CardContent class="p-3">
				<p class="text-[11px] text-muted-foreground">Обновления</p>
				<p class="mt-1 text-xl font-bold">{data.counts.updates}</p>
			</CardContent></Card
		>
		<Card
			><CardContent class="p-3">
				<p class="text-[11px] text-muted-foreground">Платежи</p>
				<p class="mt-1 text-xl font-bold">{data.counts.payments}</p>
			</CardContent></Card
		>
		<Card
			><CardContent class="p-3">
				<p class="text-[11px] text-muted-foreground">Системное</p>
				<p class="mt-1 text-xl font-bold">{data.counts.system}</p>
			</CardContent></Card
		>
	</div>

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
					<select
						id="admin-notification-kind"
						name="kind"
						class="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
					>
						<option value="system">Системное</option>
						<option value="payment">Платежи</option>
					</select>
				</div>
				<div>
					<Label for="admin-notification-target" class="text-xs">Кому</Label>
					<select
						id="admin-notification-target"
						name="target"
						bind:value={target}
						class="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
					>
						{#each NOTIFICATION_AUDIENCES as audience (audience)}
							<option value={audience}
								>{notificationAudienceLabel(audience)} ({audienceCount(audience)})</option
							>
						{/each}
						<option value="specific">Конкретному пользователю</option>
					</select>
					{#if target === 'specific'}
						<Label for="admin-notification-user" class="mt-2 block text-[11px]">Пользователь</Label>
						<select
							id="admin-notification-user"
							name="userId"
							bind:value={targetUserId}
							required
							class="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
						>
							<option value="" disabled>Выберите пользователя</option>
							{#each data.users as option (option.id)}
								<option value={option.id}>{option.name} · {option.email}</option>
							{/each}
						</select>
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
						placeholder="Например: Премиум подписка успешно продлена"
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
					<Button type="submit" class="gap-2" disabled={sendingImportant}>
						<Send class="h-4 w-4" />
						{sendingImportant ? 'Отправляем…' : 'Отправить'}
					</Button>
				</div>
			</form>
		</CardContent>
	</Card>

	<section class="space-y-3">
		<div>
			<h2 class="text-lg font-semibold">Примеры уведомлений</h2>
			<p class="text-xs text-muted-foreground">
				Отправляются всем пользователям. Каждый клик создаёт новую отправку — можно нажимать сколько
				угодно раз.
			</p>
		</div>
		<div class="grid gap-3 lg:grid-cols-3">
			<Card>
				<CardHeader>
					<CardTitle class="flex items-center gap-2 text-sm">
						<Bell class="h-4 w-4 text-primary" /> Обновления
					</CardTitle>
				</CardHeader>
				<CardContent class="space-y-3">
					{#if data.latestChapter}
						<div class="rounded-lg border border-border/50 bg-muted/20 p-3">
							<p class="text-xs font-medium">{data.latestChapter.title}</p>
							<p class="mt-1 text-[11px] text-muted-foreground">
								{data.latestChapter.bookTitle} · {data.latestChapter.volumeTitle}
							</p>
						</div>
						<form method="POST" action="?/sendExample" use:enhance>
							<input type="hidden" name="exampleKey" value="update" />
							<Button type="submit" size="sm" variant="outline" class="gap-2">
								<Sparkles class="h-3.5 w-3.5" /> Отправить пример
							</Button>
						</form>
					{:else}
						<p class="text-xs text-muted-foreground">Нет опубликованных глав для примера.</p>
					{/if}
				</CardContent>
			</Card>

			{#each ['system', 'payment'] as const as kind (kind)}
				<Card>
					<CardHeader>
						<CardTitle class="flex items-center gap-2 text-sm">
							{#if kind === 'payment'}
								<Wallet class="h-4 w-4 text-amber-500" />
							{:else}
								<Settings2 class="h-4 w-4 text-primary" />
							{/if}
							{notificationKindLabel(kind)}
						</CardTitle>
					</CardHeader>
					<CardContent class="space-y-3">
						{#each data.examples.filter((example) => example.kind === kind) as example (example.key)}
							<div class="rounded-lg border border-border/50 bg-muted/20 p-3">
								<p class="text-xs font-medium">{example.title}</p>
								<p class="mt-1 text-[11px] text-muted-foreground">{example.body}</p>
							</div>
							<form method="POST" action="?/sendExample" use:enhance>
								<input type="hidden" name="exampleKey" value={example.key} />
								<Button type="submit" size="sm" variant="outline" class="gap-2">
									<Sparkles class="h-3.5 w-3.5" /> Отправить пример
								</Button>
							</form>
						{/each}
					</CardContent>
				</Card>
			{/each}
		</div>
	</section>

	<section class="space-y-3">
		<div>
			<h2 class="text-lg font-semibold">Последние рассылки</h2>
			<p class="text-xs text-muted-foreground">
				Сгруппировано по запускам: одна рассылка — одна строка, даже если получателей много.
			</p>
		</div>
		{#if data.campaigns.length === 0}
			<Card
				><CardContent class="py-8 text-center text-sm text-muted-foreground">
					Рассылок пока нет. Создайте первую выше или опубликуйте главу.
				</CardContent></Card
			>
		{:else}
			<Card>
				<CardContent class="divide-y divide-border/50 p-0">
					{#each data.campaigns as campaign (campaign.dedupeKey)}
						<div class="flex flex-wrap items-center gap-3 px-4 py-3">
							<Badge variant="outline">{campaign.kindLabel}</Badge>
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-medium">{campaign.title}</p>
								<p class="text-[11px] text-muted-foreground">
									{formatDate(campaign.createdAt)} · прочитали {campaign.read} из {campaign.total}
								</p>
							</div>
							<form method="POST" action="?/deleteCampaign" use:enhance>
								<input type="hidden" name="dedupeKey" value={campaign.dedupeKey} />
								<Button
									type="submit"
									size="icon"
									variant="ghost"
									class="text-muted-foreground hover:text-destructive"
									aria-label="Удалить рассылку"
									title="Удалить рассылку"
								>
									<Trash2 class="h-4 w-4" />
								</Button>
							</form>
						</div>
					{/each}
				</CardContent>
			</Card>
		{/if}
	</section>
</div>
