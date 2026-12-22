<script lang="ts">
	import { untrack } from 'svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { pageTitle } from '$lib/constants/brand';
	import { strings } from '$lib/constants/strings';
	import { Button } from '$lib/components/ui/button';
	import { Switch } from '$lib/components/ui/switch';
	import { PaginationBar } from '$lib/components/ui/pagination';
	import { notificationBadge } from '$lib/client/notification-badge.svelte';
	import ConfirmModal from '$lib/components/overlay/ConfirmModal.svelte';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import {
		Bell,
		BookOpen,
		Check,
		CheckCheck,
		ChevronDown,
		EllipsisVertical,
		LoaderCircle,
		Settings2,
		Trash2,
		Wallet
	} from '@lucide/svelte';
	import type { UserNotification } from '$lib/server/notifications';
	import { notificationKindLabel, type NotificationCategory } from '$lib/notifications/kinds';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	let notificationsEnabled = $state(untrack(() => data.notificationsEnabled));
	let selectedIds = $state<string[]>([]);
	let savingSettings = $state(false);
	let marking = $state(false);
	let deleting = $state(false);
	let deleteConfirmOpen = $state(false);
	let actionError = $state('');
	let actionsMenuEl = $state<HTMLDetailsElement | null>(null);

	const isReadFilter = $derived(data.notificationsPage.filter === 'read');
	const isImportantCategory = $derived(data.notificationsPage.category === 'important');

	function categoryHref(category: NotificationCategory, kind?: 'payment' | 'system'): string {
		if (category === 'important') {
			return resolve('/notifications') + '?category=important&kind=' + (kind ?? 'payment');
		}
		return resolve('/notifications');
	}
	const allSelected = $derived(
		data.notificationsPage.items.length > 0 &&
			data.notificationsPage.items.every((item) => selectedIds.includes(item.id))
	);
	const markTargetLabel = $derived(
		selectedIds.length > 0
			? strings.notifications.markSelectedRead
			: strings.notifications.markAllRead
	);

	function formatNotificationDate(value: string): string {
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return '';
		return new Intl.DateTimeFormat('ru-RU', {
			day: '2-digit',
			month: '2-digit',
			year: 'numeric',
			timeZone: 'Europe/Moscow'
		}).format(date);
	}

	function changeFilter(event: Event & { currentTarget: HTMLSelectElement }) {
		selectedIds = [];
		const url = new URL(page.url);
		url.searchParams.delete('page');
		if (event.currentTarget.value === 'read') url.searchParams.set('filter', 'read');
		else url.searchParams.delete('filter');
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query string is appended to the current resolved route
		void goto(url.pathname + url.search, { noScroll: true, keepFocus: true });
	}

	function showUnreadInCurrentCategory() {
		const url = new URL(page.url);
		url.searchParams.delete('filter');
		url.searchParams.delete('page');
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- current resolved route with query params
		void goto(url.pathname + url.search, { noScroll: true });
	}

	function toggleSelected(id: string, checked: boolean) {
		if (checked) {
			if (!selectedIds.includes(id)) selectedIds = [...selectedIds, id];
		} else {
			selectedIds = selectedIds.filter((selected) => selected !== id);
		}
	}

	function toggleAllVisible(checked: boolean) {
		selectedIds = checked ? data.notificationsPage.items.map((item) => item.id) : [];
	}

	async function toggleNotifications(next: boolean) {
		if (savingSettings) return;
		const previous = notificationsEnabled;
		notificationsEnabled = next;
		savingSettings = true;
		actionError = '';
		try {
			const res = await fetch('/api/notifications/settings', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ enabled: next })
			});
			if (!res.ok) throw new Error('settings');
		} catch {
			notificationsEnabled = previous;
			actionError = 'Не удалось сохранить настройку уведомлений';
		} finally {
			savingSettings = false;
		}
	}

	async function markAsRead(ids?: string[]) {
		if (marking) return;
		const hasIds = Boolean(ids && ids.length > 0);
		if (!hasIds && data.notificationsPage.unreadCount === 0) return;
		marking = true;
		actionError = '';
		try {
			const res = await fetch('/api/notifications/read', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(hasIds ? { ids } : {})
			});
			if (!res.ok) throw new Error('read');
			const payload = (await res.json()) as { unreadCount?: number };
			if (typeof payload.unreadCount === 'number') notificationBadge.setCount(payload.unreadCount);
			selectedIds = [];
			await invalidateAll();
		} catch {
			actionError = 'Не удалось отметить уведомления прочитанными';
		} finally {
			marking = false;
		}
	}

	function markOneRead(item: UserNotification) {
		if (item.readAt) return;
		selectedIds = selectedIds.filter((id) => id !== item.id);
		void fetch('/api/notifications/read', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ids: [item.id] }),
			keepalive: true
		})
			.then(async (res) => {
				if (!res.ok) return;
				const payload = (await res.json()) as { unreadCount?: number };
				if (typeof payload.unreadCount === 'number')
					notificationBadge.setCount(payload.unreadCount);
			})
			.catch(() => {});
	}

	function requestDeleteSelected() {
		if (selectedIds.length === 0) return;
		deleteConfirmOpen = true;
	}

	async function confirmDeleteSelected() {
		if (deleting || selectedIds.length === 0) return;
		deleting = true;
		actionError = '';
		try {
			const res = await fetch('/api/notifications/delete', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ ids: selectedIds })
			});
			if (!res.ok) throw new Error('delete');
			const payload = (await res.json()) as { unreadCount?: number };
			if (typeof payload.unreadCount === 'number') notificationBadge.setCount(payload.unreadCount);
			selectedIds = [];
			deleteConfirmOpen = false;
			await invalidateAll();
		} catch {
			actionError = 'Не удалось удалить уведомления';
		} finally {
			deleting = false;
		}
	}

	function closeActionsMenu() {
		if (actionsMenuEl) actionsMenuEl.open = false;
	}

	function scrollToSettings() {
		closeActionsMenu();
		const target = document.getElementById('notification-settings');
		target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
		requestAnimationFrame(() => {
			target?.querySelector<HTMLElement>('[role="switch"]')?.focus();
		});
	}

	function goToPage(nextPage: number) {
		selectedIds = [];
		const url = new URL(page.url);
		if (nextPage <= 1) url.searchParams.delete('page');
		else url.searchParams.set('page', String(nextPage));
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query string is appended to the current resolved route
		void goto(url.pathname + url.search, { noScroll: true, keepFocus: true });
	}
</script>

<svelte:head>
	<title>{pageTitle(strings.notifications.title)}</title>
	<meta name="description" content={strings.notifications.description} />
</svelte:head>

<div class="layout-content mx-auto max-w-5xl py-6 md:py-8">
	<div class="mb-5 flex flex-wrap items-center justify-between gap-3">
		<h1 class="text-2xl font-bold tracking-tight sm:text-3xl">
			{strings.notifications.title}
		</h1>
	</div>

	<!-- eslint-disable svelte/no-navigation-without-resolve -- query params are appended to the resolved route -->
	<nav class="mb-2 flex flex-wrap items-center gap-1.5" aria-label="Категории уведомлений">
		<a
			href={categoryHref('updates')}
			onclick={() => (selectedIds = [])}
			aria-current={!isImportantCategory ? 'page' : undefined}
			class="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition {!isImportantCategory
				? 'bg-primary text-primary-foreground'
				: 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'}"
		>
			{strings.notifications.updates}
			<span class="text-[11px] font-semibold opacity-80">{data.notificationsPage.updatesTotal}</span
			>
		</a>
		<a
			href={categoryHref('important')}
			onclick={() => (selectedIds = [])}
			aria-current={isImportantCategory ? 'page' : undefined}
			class="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition {isImportantCategory
				? 'bg-primary text-primary-foreground'
				: 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'}"
		>
			{strings.notifications.important}
			<span class="text-[11px] font-semibold opacity-80"
				>{data.notificationsPage.importantTotal}</span
			>
		</a>
	</nav>

	{#if isImportantCategory}
		<nav class="mb-4 flex flex-wrap items-center gap-2" aria-label="Типы важных уведомлений">
			{#each [{ id: 'payment' as const, count: data.notificationsPage.paymentTotal }, { id: 'system' as const, count: data.notificationsPage.systemTotal }] as tab (tab.id)}
				<a
					href={categoryHref('important', tab.id)}
					onclick={() => (selectedIds = [])}
					aria-current={data.notificationsPage.importantKind === tab.id ? 'page' : undefined}
					class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition {data
						.notificationsPage.importantKind === tab.id
						? 'bg-primary text-primary-foreground'
						: 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'}"
				>
					{notificationKindLabel(tab.id)}
					<span class="text-[10px] font-semibold opacity-80">{tab.count}</span>
				</a>
			{/each}
		</nav>
	{/if}
	<!-- eslint-enable svelte/no-navigation-without-resolve -->

	<div class="mb-4 flex flex-wrap items-center gap-2">
		<label class="relative inline-flex items-center">
			<select
				value={isReadFilter ? 'read' : 'unread'}
				onchange={changeFilter}
				aria-label="Фильтр уведомлений по прочтению"
				class="h-9 cursor-pointer appearance-none rounded-full border border-border/60 bg-background/60 pr-9 pl-4 text-xs font-medium text-foreground transition outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
			>
				<option value="unread">{strings.notifications.newFilter}</option>
				<option value="read">{strings.notifications.readFilter}</option>
			</select>
			<ChevronDown class="pointer-events-none absolute right-3 h-3.5 w-3.5 text-muted-foreground" />
		</label>

		{#if selectedIds.length > 0}
			<span class="text-xs text-muted-foreground"
				>{strings.notifications.selectedCount(selectedIds.length)}</span
			>
		{/if}

		<div class="ml-auto flex items-center gap-1">
			<button
				type="button"
				class="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition hover:brightness-110 disabled:opacity-40"
				aria-label={markTargetLabel}
				title={markTargetLabel}
				onclick={() => void markAsRead(selectedIds.length > 0 ? selectedIds : undefined)}
				disabled={marking || (selectedIds.length === 0 && data.notificationsPage.unreadCount === 0)}
			>
				{#if marking}
					<LoaderCircle class="h-4 w-4 animate-spin" />
				{:else}
					<Check class="h-4 w-4" />
				{/if}
			</button>
			<button
				type="button"
				class="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive disabled:opacity-35"
				aria-label={strings.notifications.deleteSelected}
				title={strings.notifications.deleteSelected}
				onclick={requestDeleteSelected}
				disabled={selectedIds.length === 0 || deleting}
			>
				<Trash2 class="h-4 w-4" />
			</button>
			<details bind:this={actionsMenuEl} class="relative">
				<summary
					class="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground [&::-webkit-details-marker]:hidden"
					aria-label={strings.notifications.actionsMenu}
					title={strings.notifications.actionsMenu}
				>
					<EllipsisVertical class="h-4 w-4" />
				</summary>
				<div
					class="absolute right-0 z-30 mt-1 w-52 rounded-xl border border-border/60 bg-popover p-1.5 text-popover-foreground shadow-2xl"
				>
					<button
						type="button"
						class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition hover:bg-muted disabled:opacity-40"
						onclick={() => {
							closeActionsMenu();
							void markAsRead();
						}}
						disabled={marking || data.notificationsPage.unreadCount === 0}
					>
						<CheckCheck class="h-4 w-4" />
						{strings.notifications.markAllRead}
					</button>
					<button
						type="button"
						class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition hover:bg-muted"
						onclick={scrollToSettings}
					>
						<Settings2 class="h-4 w-4" />
						{strings.notifications.settingsLink}
					</button>
				</div>
			</details>
		</div>
	</div>

	{#if actionError}
		<p class="mb-3 text-xs text-destructive" role="alert">{actionError}</p>
	{/if}

	{#if data.notificationsPage.items.length === 0}
		<div
			class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-card/50 p-12 text-center"
		>
			<div
				class="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground"
			>
				<Bell class="h-8 w-8" />
			</div>
			<h2 class="text-lg font-semibold">
				{isReadFilter ? strings.notifications.emptyReadTitle : strings.notifications.emptyNewTitle}
			</h2>
			<p class="mt-1.5 max-w-md text-xs text-muted-foreground sm:text-sm">
				{strings.notifications.emptyDescription}
			</p>
			{#if isReadFilter}
				<Button class="mt-6 gap-2" onclick={showUnreadInCurrentCategory}>
					<Bell class="h-4 w-4" />
					{strings.notifications.newFilter}
				</Button>
			{:else}
				<Button href={resolve('/books')} class="mt-6 gap-2">
					<BookOpen class="h-4 w-4" />
					{strings.nav.catalog}
				</Button>
			{/if}
		</div>
	{:else}
		<ul class="space-y-2" data-slot="notifications-list">
			{#each data.notificationsPage.items as item (item.id)}
				<li
					data-slot="notification-item"
					data-unread={!item.readAt}
					class="flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition {item.readAt
						? 'border-border/60 bg-card/40'
						: 'border-primary/25 bg-card/70 hover:border-primary/45'}"
				>
					<a
						href={item.href ? resolve(item.href as '/') : undefined}
						onclick={() => markOneRead(item)}
						class="flex min-w-0 flex-1 items-center gap-3"
					>
						{#if item.coverUrl}
							<BlurhashImage
								src={item.coverUrl}
								blurhash={item.coverBlurhash}
								alt={item.bookTitle ?? item.title ?? strings.notifications.title}
								class="h-14 w-14 shrink-0 rounded-lg object-cover"
								loading="lazy"
							/>
						{:else if item.kind === 'payment'}
							<span
								class="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500"
							>
								<Wallet class="h-6 w-6" />
							</span>
						{:else if item.kind === 'system'}
							<span
								class="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
							>
								<Bell class="h-6 w-6" />
							</span>
						{:else}
							<span
								class="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
							>
								<BookOpen class="h-6 w-6" />
							</span>
						{/if}
						<span class="min-w-0 flex-1">
							{#if item.kind === 'new_chapter'}
								<span
									class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold tracking-wide text-primary uppercase"
								>
									<span>{strings.notifications.newChapter}</span>
									<span class="font-normal tracking-normal text-muted-foreground normal-case">
										{item.bookTitle}{#if item.volumeTitle}
											· {item.volumeTitle}{/if}
									</span>
								</span>
								<span class="mt-1 block text-sm leading-snug font-medium text-foreground">
									{item.title ?? item.chapterTitle}
								</span>
							{:else}
								<span class="block text-[10px] font-semibold tracking-wide text-primary uppercase"
									>{notificationKindLabel(item.kind)}</span
								>
								<span class="mt-1 block text-sm leading-snug font-medium text-foreground">
									{item.title ?? notificationKindLabel(item.kind)}
								</span>
								{#if item.body}
									<span class="mt-1 block text-xs leading-snug text-muted-foreground">
										{item.body}
									</span>
								{/if}
							{/if}
							<span class="mt-1 block text-[11px] text-muted-foreground tabular-nums">
								{formatNotificationDate(item.createdAt)}
							</span>
						</span>
					</a>
					<label class="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center">
						<input
							type="checkbox"
							class="h-4 w-4 cursor-pointer accent-primary"
							checked={selectedIds.includes(item.id)}
							onchange={(event) => toggleSelected(item.id, event.currentTarget.checked)}
							aria-label="{strings.notifications.selectItem}: {item.title ??
								item.chapterTitle ??
								notificationKindLabel(item.kind)}"
						/>
					</label>
				</li>
			{/each}
		</ul>

		<div class="mt-2 flex items-center justify-between gap-3">
			<label class="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
				<input
					type="checkbox"
					class="h-4 w-4 cursor-pointer accent-primary"
					checked={allSelected}
					onchange={(event) => toggleAllVisible(event.currentTarget.checked)}
				/>
				<span>{allSelected ? 'Снять выбор со страницы' : 'Выбрать все на странице'}</span>
			</label>
		</div>

		{#if data.notificationsPage.total > data.notificationsPage.pageSize}
			<PaginationBar
				totalItems={data.notificationsPage.total}
				currentPage={data.notificationsPage.page}
				pageSize={data.notificationsPage.pageSize}
				onPageChange={goToPage}
			/>
		{/if}
	{/if}

	<section
		id="notification-settings"
		class="mt-10 scroll-mt-24 rounded-2xl border border-border/60 bg-card/50 p-4"
		aria-label={strings.notifications.settingsTitle}
	>
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="flex min-w-0 items-center gap-3">
				<div
					class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted/60 text-muted-foreground"
				>
					<Bell class="h-4 w-4" />
				</div>
				<div class="min-w-0">
					<p class="text-sm font-medium">{strings.notifications.settingsTitle}</p>
					<p class="text-xs text-muted-foreground">{strings.notifications.settingsHint}</p>
				</div>
			</div>
			<div class="flex items-center gap-2">
				<span class="text-[11px] text-muted-foreground">
					{notificationsEnabled
						? strings.notifications.settingsEnabled
						: strings.notifications.settingsDisabled}
				</span>
				<Switch
					checked={notificationsEnabled}
					onCheckedChange={(checked) => void toggleNotifications(checked)}
					disabled={savingSettings}
					aria-label={strings.notifications.settingsTitle}
				/>
			</div>
		</div>
	</section>
</div>

<ConfirmModal
	open={deleteConfirmOpen}
	title={strings.notifications.deleteConfirmTitle}
	description={strings.notifications.deleteConfirmDescription(selectedIds.length)}
	confirmLabel={strings.notifications.deleteSelected}
	destructive={true}
	confirming={deleting}
	onConfirm={() => void confirmDeleteSelected()}
	onCancel={() => {
		if (!deleting) deleteConfirmOpen = false;
	}}
/>
