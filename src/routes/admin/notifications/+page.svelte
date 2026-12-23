<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { adminTitle } from '$lib/constants/brand';
	import adminStrings from '$lib/constants/strings-admin';
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page as currentPage } from '$app/state';
	import ConfirmModal from '$lib/components/overlay/ConfirmModal.svelte';
	import {
		Bell,
		ListFilter,
		Search,
		Send,
		Settings2,
		Sparkles,
		Trash2,
		Wallet,
		X
	} from '@lucide/svelte';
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
	import { PaginationBar } from '$lib/components/ui/pagination';
	import {
		NOTIFICATION_KINDS,
		notificationKindLabel,
		type NotificationKind
	} from '$lib/notifications/kinds';
	import {
		NOTIFICATION_AUDIENCES,
		notificationAudienceLabel,
		type NotificationAudience
	} from '$lib/notifications/audiences';
	import { formatLocalDateTime } from '$lib/utils/time';
	import type { NotificationCampaignSort } from '$lib/server/notifications';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	type AdminNotificationsTab = 'send' | 'examples' | 'campaigns' | 'buttons';
	const initialUrl = untrack(() => currentPage.url);
	let activeTab = $state<AdminNotificationsTab>(
		initialUrl.searchParams.has('q') ||
			initialUrl.searchParams.has('kind') ||
			initialUrl.searchParams.has('sort') ||
			initialUrl.searchParams.has('page')
			? 'campaigns'
			: 'send'
	);
	let campaignSearch = $state(untrack(() => data.campaigns.q));
	let campaignKind = $state<NotificationKind | 'all'>(untrack(() => data.campaigns.kind));
	let campaignSort = $state(untrack(() => data.campaigns.sort));

	$effect(() => {
		campaignSearch = data.campaigns.q;
		campaignKind = data.campaigns.kind;
		campaignSort = data.campaigns.sort;
	});

	const campaignKindFilters: Array<{ value: NotificationKind | 'all'; label: string }> = [
		{ value: 'all', label: 'Все виды' },
		...NOTIFICATION_KINDS.map((kind) => ({ value: kind, label: notificationKindLabel(kind) }))
	];
	const campaignSortOptions = [
		{ value: 'newest', label: 'Сначала новые' },
		{ value: 'oldest', label: 'Сначала старые' },
		{ value: 'most_read', label: 'Больше прочитанных' },
		{ value: 'least_read', label: 'Меньше прочитанных' },
		{ value: 'largest', label: 'Большие рассылки' },
		{ value: 'smallest', label: 'Маленькие рассылки' },
		{ value: 'title', label: 'По заголовку' }
	] as const;

	function navigateCampaignFilters(patch: {
		q?: string;
		kind?: NotificationKind | 'all';
		sort?: NotificationCampaignSort;
		page?: number;
	}) {
		const q = patch.q ?? campaignSearch;
		const kind = patch.kind ?? campaignKind;
		const sort = patch.sort ?? campaignSort;
		const url = new URL(currentPage.url);
		if (q.trim()) url.searchParams.set('q', q.trim());
		else url.searchParams.delete('q');
		if (kind !== 'all') url.searchParams.set('kind', kind);
		else url.searchParams.delete('kind');
		if (sort !== 'newest') url.searchParams.set('sort', sort);
		else url.searchParams.delete('sort');
		const pageNumber = patch.page ?? 1;
		if (pageNumber > 1) url.searchParams.set('page', String(pageNumber));
		else url.searchParams.delete('page');
		const query = url.searchParams.toString();
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query params are appended to the resolved route
		void goto(resolve('/admin/notifications') + (query ? '?' + query : ''), {
			noScroll: true,
			keepFocus: true
		});
	}

	function submitCampaignFilters(event: SubmitEvent) {
		event.preventDefault();
		const form = new FormData(event.currentTarget as HTMLFormElement);
		campaignSearch = String(form.get('q') ?? '').trim();
		campaignKind = String(form.get('kind') ?? 'all') as NotificationKind | 'all';
		campaignSort = String(form.get('sort') ?? 'newest') as NotificationCampaignSort;
		navigateCampaignFilters({ q: campaignSearch, kind: campaignKind, sort: campaignSort, page: 1 });
	}

	const campaignFiltersActive = $derived(
		Boolean(
			data.campaigns.q ||
			data.campaigns.kind !== 'all' ||
			data.campaigns.sort !== 'newest' ||
			data.campaigns.page > 1
		)
	);

	function campaignReadPercent(read: number, total: number): number {
		return total > 0 ? Math.round((read / total) * 100) : 0;
	}

	function resetCampaignFilters() {
		campaignSearch = '';
		campaignKind = 'all';
		campaignSort = 'newest';
		navigateCampaignFilters({ q: '', kind: 'all', sort: 'newest', page: 1 });
	}

	let target = $state(untrack(() => (data.selectedUserId ? 'specific' : 'all')));
	let targetUserId = $state(untrack(() => data.selectedUserId ?? ''));
	let lastPreselectedUserId: string | null = null;
	let sendingImportant = $state(false);
	// Examples default to the current admin only: one accidental click must
	// never message every user. Broadcast audiences always go through a confirm.
	let exampleTarget = $state<NotificationAudience | 'specific'>('self');
	let exampleUserId = $state('');
	const exampleTargetReady = $derived(exampleTarget !== 'specific' || Boolean(exampleUserId));
	let savingTelegramButtons = $state(false);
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

	function exampleSummary(key: string): { title: string; body: string } {
		if (key === 'update') {
			const chapter = data.latestChapter;
			if (!chapter) return { title: 'Обновления', body: '' };
			return {
				title: 'Обновления: ' + chapter.title,
				body: chapter.bookTitle + ' · ' + chapter.volumeTitle
			};
		}
		const example = data.examples.find((item) => item.key === key);
		return {
			title: example?.title ?? 'Пример уведомления',
			body: example?.body ?? ''
		};
	}

	function exampleRecipientInfo(): { count: number; label: string } {
		if (exampleTarget === 'specific') {
			const selected = data.users.find((option) => option.id === exampleUserId);
			return {
				count: exampleUserId ? 1 : 0,
				label: selected ? selected.name + ' · ' + selected.email : 'Конкретному пользователю'
			};
		}
		return {
			count: audienceCount(exampleTarget),
			label: notificationAudienceLabel(exampleTarget)
		};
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
	<title>{adminTitle(adminStrings.notificationsTitle)}</title>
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

	<div class="flex flex-wrap gap-1.5 rounded-xl border border-border/60 bg-muted/30 p-1">
		<button
			type="button"
			onclick={() => (activeTab = 'send')}
			aria-pressed={activeTab === 'send'}
			class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition {activeTab ===
			'send'
				? 'bg-background text-foreground shadow-sm'
				: 'text-muted-foreground hover:bg-background/50 hover:text-foreground'}"
		>
			<Send class="h-4 w-4" /> Рассылка
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'examples')}
			aria-pressed={activeTab === 'examples'}
			class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition {activeTab ===
			'examples'
				? 'bg-background text-foreground shadow-sm'
				: 'text-muted-foreground hover:bg-background/50 hover:text-foreground'}"
		>
			<Sparkles class="h-4 w-4" /> Примеры
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'buttons')}
			aria-pressed={activeTab === 'buttons'}
			class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition {activeTab ===
			'buttons'
				? 'bg-background text-foreground shadow-sm'
				: 'text-muted-foreground hover:bg-background/50 hover:text-foreground'}"
		>
			<Settings2 class="h-4 w-4" /> Кнопки Telegram
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'campaigns')}
			aria-pressed={activeTab === 'campaigns'}
			class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition {activeTab ===
			'campaigns'
				? 'bg-background text-foreground shadow-sm'
				: 'text-muted-foreground hover:bg-background/50 hover:text-foreground'}"
		>
			<ListFilter class="h-4 w-4" /> Последние рассылки
			<span class="rounded-full bg-muted px-1.5 text-[11px] tabular-nums"
				>{data.campaigns.total}</span
			>
		</button>
	</div>

	{#if activeTab === 'send'}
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
							<Label for="admin-notification-user" class="mt-2 block text-[11px]"
								>Пользователь</Label
							>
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
						<Button type="submit" class="gap-2" disabled={sendingImportant}>
							<Send class="h-4 w-4" />
							{sendingImportant ? 'Отправляем…' : 'Отправить'}
						</Button>
					</div>
				</form>
			</CardContent>
		</Card>
	{:else if activeTab === 'examples'}
		<section class="space-y-3">
			<div>
				<h2 class="text-lg font-semibold">Примеры уведомлений</h2>
				<p class="text-xs text-muted-foreground">
					Выберите получателей ниже. По умолчанию пример уходит только вам. Отправка другим
					получателям — после подтверждения с числом получателей и текстом примера. После отправки
					кнопки ненадолго блокируются. Учитываются настройки категории у получателя.
				</p>
			</div>
			<Card>
				<CardContent class="grid gap-3 p-4 sm:grid-cols-2 lg:max-w-2xl">
					<div>
						<Label for="admin-example-target" class="text-xs">Кому отправить пример</Label>
						<select
							id="admin-example-target"
							bind:value={exampleTarget}
							class="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
						>
							{#each NOTIFICATION_AUDIENCES as audience (audience)}
								<option value={audience}
									>{notificationAudienceLabel(audience)} ({audienceCount(audience)})</option
								>
							{/each}
							<option value="specific">Конкретному пользователю</option>
						</select>
					</div>
					{#if exampleTarget === 'specific'}
						<div>
							<Label for="admin-example-user" class="text-xs">Пользователь</Label>
							<select
								id="admin-example-user"
								bind:value={exampleUserId}
								class="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
							>
								<option value="" disabled>Выберите пользователя</option>
								{#each data.users as option (option.id)}
									<option value={option.id}>{option.name} · {option.email}</option>
								{/each}
							</select>
						</div>
					{/if}
				</CardContent>
			</Card>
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
							<form method="POST" action="?/sendExample" use:enhance={exampleEnhance}>
								<input type="hidden" name="exampleKey" value="update" />
								<input type="hidden" name="target" value={exampleTarget} />
								{#if exampleTarget === 'specific'}
									<input type="hidden" name="userId" value={exampleUserId} />
								{/if}
								<Button
									type="submit"
									size="sm"
									variant="outline"
									class="gap-2"
									disabled={!exampleTargetReady || exampleSending || exampleCooldown}
								>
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
								<form method="POST" action="?/sendExample" use:enhance={exampleEnhance}>
									<input type="hidden" name="exampleKey" value={example.key} />
									<input type="hidden" name="target" value={exampleTarget} />
									{#if exampleTarget === 'specific'}
										<input type="hidden" name="userId" value={exampleUserId} />
									{/if}
									<Button
										type="submit"
										size="sm"
										variant="outline"
										class="gap-2"
										disabled={!exampleTargetReady || exampleSending || exampleCooldown}
									>
										<Sparkles class="h-3.5 w-3.5" /> Отправить пример
									</Button>
								</form>
							{/each}
						</CardContent>
					</Card>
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
	{:else if activeTab === 'buttons'}
		<section class="space-y-3">
			<div>
				<h2 class="text-lg font-semibold">Кнопки Telegram</h2>
				<p class="text-xs text-muted-foreground">
					Подписи и видимость встроенных кнопок в Telegram-уведомлениях. Изменения применяются к
					новым отправкам; уже поставленные в очередь сообщения сохраняют свой снимок кнопок.
				</p>
			</div>
			<Card>
				<CardContent class="p-4 sm:p-5">
					<form
						method="POST"
						action="?/saveTelegramButtons"
						use:enhance={() => {
							savingTelegramButtons = true;
							return async ({ update }) => {
								try {
									await update({ reset: false });
								} finally {
									savingTelegramButtons = false;
								}
							};
						}}
						class="space-y-4"
					>
						<div
							class="flex flex-wrap gap-x-4 gap-y-1 rounded-lg bg-muted/30 px-3 py-2 text-xs text-muted-foreground"
						>
							<span>
								Основное зеркало:
								<span class="font-medium break-all text-foreground"
									>{data.telegramButtonOrigins.primary ?? 'не задано'}</span
								>
							</span>
							<span>
								RU-зеркало:
								<span class="font-medium break-all text-foreground"
									>{data.telegramButtonOrigins.ru ?? 'не задано'}</span
								>
							</span>
							{#if !data.telegramButtonOrigins.primary || !data.telegramButtonOrigins.ru}
								<span class="text-amber-600 dark:text-amber-400"
									>Без адреса зеркала его кнопка не отправляется.</span
								>
							{/if}
						</div>

						<div class="grid gap-3 lg:grid-cols-2">
							<fieldset class="min-w-0 rounded-xl border border-border/60 p-3">
								<legend class="px-1 text-sm font-semibold">Открыть уведомление</legend>
								<p class="text-xs text-muted-foreground">Всегда ведёт на /notifications.</p>
								<div class="mt-3 space-y-2">
									<div class="grid gap-2 sm:grid-cols-[minmax(0,150px)_minmax(0,1fr)] sm:items-end">
										<label
											class="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border/60 bg-muted/20 px-2.5"
										>
											<input
												type="checkbox"
												name="primaryOpenEnabled"
												class="h-4 w-4 accent-primary"
												checked={data.telegramButtons.primaryOpenEnabled}
												aria-label="Показывать кнопку «Открыть уведомление» — основное зеркало"
											/>
											<span class="text-xs font-medium">Основное зеркало</span>
										</label>
										<div>
											<Label
												for="telegram-button-primary-open"
												class="text-[11px] text-muted-foreground">Подпись кнопки</Label
											>
											<Input
												id="telegram-button-primary-open"
												name="primaryOpenText"
												value={data.telegramButtons.primaryOpenText}
												maxlength={64}
												required
												aria-label="Подпись кнопки «Открыть уведомление» — основное зеркало"
											/>
										</div>
									</div>
									<div class="grid gap-2 sm:grid-cols-[minmax(0,150px)_minmax(0,1fr)] sm:items-end">
										<label
											class="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border/60 bg-muted/20 px-2.5"
										>
											<input
												type="checkbox"
												name="ruOpenEnabled"
												class="h-4 w-4 accent-primary"
												checked={data.telegramButtons.ruOpenEnabled}
												aria-label="Показывать кнопку «Открыть уведомление» — RU-зеркало"
											/>
											<span class="text-xs font-medium">RU-зеркало</span>
										</label>
										<div>
											<Label for="telegram-button-ru-open" class="text-[11px] text-muted-foreground"
												>Подпись кнопки</Label
											>
											<Input
												id="telegram-button-ru-open"
												name="ruOpenText"
												value={data.telegramButtons.ruOpenText}
												maxlength={64}
												required
												aria-label="Подпись кнопки «Открыть уведомление» — RU-зеркало"
											/>
										</div>
									</div>
								</div>
							</fieldset>
							<fieldset class="min-w-0 rounded-xl border border-border/60 p-3">
								<legend class="px-1 text-sm font-semibold">Слушать</legend>
								<p class="text-xs text-muted-foreground">Только у уведомления о новой главе.</p>
								<div class="mt-3 space-y-2">
									<div class="grid gap-2 sm:grid-cols-[minmax(0,150px)_minmax(0,1fr)] sm:items-end">
										<label
											class="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border/60 bg-muted/20 px-2.5"
										>
											<input
												type="checkbox"
												name="primaryListenEnabled"
												class="h-4 w-4 accent-primary"
												checked={data.telegramButtons.primaryListenEnabled}
												aria-label="Показывать кнопку «Слушать» — основное зеркало"
											/>
											<span class="text-xs font-medium">Основное зеркало</span>
										</label>
										<div>
											<Label
												for="telegram-button-primary-listen"
												class="text-[11px] text-muted-foreground">Подпись кнопки</Label
											>
											<Input
												id="telegram-button-primary-listen"
												name="primaryListenText"
												value={data.telegramButtons.primaryListenText}
												maxlength={64}
												required
												aria-label="Подпись кнопки «Слушать» — основное зеркало"
											/>
										</div>
									</div>
									<div class="grid gap-2 sm:grid-cols-[minmax(0,150px)_minmax(0,1fr)] sm:items-end">
										<label
											class="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border/60 bg-muted/20 px-2.5"
										>
											<input
												type="checkbox"
												name="ruListenEnabled"
												class="h-4 w-4 accent-primary"
												checked={data.telegramButtons.ruListenEnabled}
												aria-label="Показывать кнопку «Слушать» — RU-зеркало"
											/>
											<span class="text-xs font-medium">RU-зеркало</span>
										</label>
										<div>
											<Label
												for="telegram-button-ru-listen"
												class="text-[11px] text-muted-foreground">Подпись кнопки</Label
											>
											<Input
												id="telegram-button-ru-listen"
												name="ruListenText"
												value={data.telegramButtons.ruListenText}
												maxlength={64}
												required
												aria-label="Подпись кнопки «Слушать» — RU-зеркало"
											/>
										</div>
									</div>
								</div>
							</fieldset>
						</div>
						<div class="flex flex-wrap items-center justify-between gap-3">
							<p class="max-w-xl text-xs text-muted-foreground">
								До 64 символов на подпись. Каждая из четырёх кнопок включается отдельно; подпись
								выключенной кнопки всё равно должна быть заполнена.
							</p>
							<Button type="submit" disabled={savingTelegramButtons}>
								{savingTelegramButtons ? 'Сохраняем…' : 'Сохранить настройки кнопок'}
							</Button>
						</div>
					</form>
				</CardContent>
			</Card>
		</section>
	{:else}
		<section class="space-y-3">
			<div class="flex flex-wrap items-end justify-between gap-3">
				<div>
					<h2 class="text-lg font-semibold">Последние рассылки</h2>
					<p class="text-xs text-muted-foreground">
						Сгруппировано по запускам: одна рассылка — одна строка, даже если получателей много. При
						удалении уведомления удаляются сразу, а сообщения в Telegram — по возможности, если для
						них сохранён идентификатор.
					</p>
				</div>
				{#if campaignFiltersActive}
					<Button
						type="button"
						size="sm"
						variant="ghost"
						class="gap-1.5"
						onclick={resetCampaignFilters}
					>
						<X class="h-3.5 w-3.5" /> Сбросить фильтры
					</Button>
				{/if}
			</div>

			<Card>
				<CardContent class="p-3 sm:p-4">
					<form
						method="GET"
						action={resolve('/admin/notifications')}
						onsubmit={submitCampaignFilters}
						class="grid gap-2 md:grid-cols-[minmax(0,1fr)_180px_190px_auto]"
					>
						<label class="relative block">
							<span class="sr-only">Поиск по рассылкам</span>
							<Search
								class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
							/>
							<input
								name="q"
								type="search"
								bind:value={campaignSearch}
								maxlength="120"
								placeholder="Заголовок, текст или ключ рассылки…"
								class="h-9 w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm"
							/>
						</label>
						<select
							name="kind"
							aria-label="Тип рассылки"
							bind:value={campaignKind}
							class="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
						>
							{#each campaignKindFilters as option (option.value)}
								<option value={option.value}>{option.label}</option>
							{/each}
						</select>
						<select
							name="sort"
							aria-label="Сортировка рассылок"
							bind:value={campaignSort}
							class="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
						>
							{#each campaignSortOptions as option (option.value)}
								<option value={option.value}>{option.label}</option>
							{/each}
						</select>
						<Button type="submit" class="gap-2"><Search class="h-4 w-4" /> Найти</Button>
					</form>
				</CardContent>
			</Card>

			{#if data.campaigns.items.length === 0}
				<Card>
					<CardContent class="py-10 text-center text-sm text-muted-foreground">
						{#if campaignFiltersActive}
							Ничего не найдено. Измените запрос, тип или сортировку.
						{:else}
							Рассылок пока нет. Создайте первую выше или опубликуйте главу.
						{/if}
					</CardContent>
				</Card>
			{:else}
				<Card>
					<CardContent class="divide-y divide-border/50 p-0">
						{#each data.campaigns.items as campaign (campaign.dedupeKey)}
							<div class="flex flex-wrap items-center gap-3 px-4 py-3.5">
								<div class="min-w-0 flex-1">
									<div class="flex flex-wrap items-center gap-2">
										<Badge variant="outline">{campaign.kindLabel}</Badge>
										<span class="text-[11px] text-muted-foreground tabular-nums">
											{formatDate(campaign.createdAt)}
										</span>
									</div>
									<p class="mt-1 truncate text-sm font-medium">{campaign.title}</p>
									{#if campaign.body}
										<p class="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{campaign.body}</p>
									{/if}
								</div>
								<div class="w-36 shrink-0">
									<div
										class="flex items-center justify-between gap-2 text-[11px] text-muted-foreground"
									>
										<span>Прочитано</span>
										<span class="tabular-nums">{campaign.read} / {campaign.total}</span>
									</div>
									<div class="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
										<div
											class="h-full rounded-full bg-primary"
											style="width: {campaignReadPercent(campaign.read, campaign.total)}%"
										></div>
									</div>
								</div>
								<form method="POST" action="?/deleteCampaign" use:enhance>
									<input type="hidden" name="dedupeKey" value={campaign.dedupeKey} />
									<Button
										type="submit"
										size="icon"
										variant="ghost"
										class="text-muted-foreground hover:text-destructive"
										aria-label="Удалить рассылку"
										title="Удалить рассылку и попытаться удалить её сообщения Telegram"
									>
										<Trash2 class="h-4 w-4" />
									</Button>
								</form>
							</div>
						{/each}
					</CardContent>
				</Card>
				<div class="flex flex-wrap items-center justify-between gap-3">
					<p class="text-xs text-muted-foreground">
						Показано {data.campaigns.items.length} из {data.campaigns.total} · страница {data
							.campaigns.page} из {data.campaigns.totalPages}
					</p>
					{#if data.campaigns.total > data.campaigns.pageSize}
						<PaginationBar
							totalItems={data.campaigns.total}
							currentPage={data.campaigns.page}
							pageSize={data.campaigns.pageSize}
							showItemCount={false}
							onPageChange={(nextPage) => navigateCampaignFilters({ page: nextPage })}
						/>
					{/if}
				</div>
			{/if}
		</section>
	{/if}
</div>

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
