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
	import { formatLocalDateTime } from '$lib/utils/time';
	import { Bell, BookOpen, CheckCheck, ChevronRight, LoaderCircle } from '@lucide/svelte';
	import type { ChapterNotification } from '$lib/server/notifications';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	let notificationsEnabled = $state(untrack(() => data.notificationsEnabled));
	let savingSettings = $state(false);
	let readingAll = $state(false);
	let actionError = $state('');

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

	async function markAllRead() {
		if (readingAll || data.notificationsPage.unreadCount === 0) return;
		readingAll = true;
		actionError = '';
		try {
			const res = await fetch('/api/notifications/read', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: '{}'
			});
			if (!res.ok) throw new Error('read-all');
			const payload = (await res.json()) as { unreadCount?: number };
			if (typeof payload.unreadCount === 'number') notificationBadge.setCount(payload.unreadCount);
			await invalidateAll();
		} catch {
			actionError = 'Не удалось отметить уведомления прочитанными';
		} finally {
			readingAll = false;
		}
	}

	function markOneRead(item: ChapterNotification) {
		if (item.readAt) return;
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

	function goToPage(nextPage: number) {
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

<div class="layout-content mx-auto max-w-3xl py-6 md:py-10">
	<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-3">
			<div
				class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary shadow-sm"
			>
				<Bell class="h-5 w-5" />
			</div>
			<div>
				<h1 class="text-2xl font-bold tracking-tight sm:text-3xl">
					{strings.notifications.title}
				</h1>
				<p class="text-xs text-muted-foreground sm:text-sm">
					{strings.notifications.description}
				</p>
			</div>
		</div>
	</div>

	<section
		class="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card/60 p-4"
		aria-label={strings.notifications.settingsTitle}
	>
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
	</section>

	<div class="mb-4 flex flex-wrap items-center gap-2">
		<a
			href={resolve('/notifications')}
			aria-current={data.notificationsPage.filter === 'all' ? 'page' : undefined}
			class="rounded-lg px-3 py-1.5 text-sm font-medium transition {data.notificationsPage
				.filter === 'all'
				? 'bg-primary text-primary-foreground'
				: 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'}"
		>
			{strings.notifications.all}
		</a>
		<!-- eslint-disable svelte/no-navigation-without-resolve -- query string on a resolved route -->
		<a
			href={resolve('/notifications') + '?filter=unread'}
			aria-current={data.notificationsPage.filter === 'unread' ? 'page' : undefined}
			class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition {data
				.notificationsPage.filter === 'unread'
				? 'bg-primary text-primary-foreground'
				: 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'}"
		>
			{strings.notifications.unread}
			{#if data.notificationsPage.unreadCount > 0}
				<span class="rounded-full bg-primary/15 px-1.5 text-[10px] font-bold">
					{data.notificationsPage.unreadCount > 99 ? '99+' : data.notificationsPage.unreadCount}
				</span>
			{/if}
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
		<Button
			variant="outline"
			size="sm"
			class="ml-auto gap-1.5"
			onclick={() => void markAllRead()}
			disabled={readingAll || data.notificationsPage.unreadCount === 0}
		>
			{#if readingAll}
				<LoaderCircle class="h-3.5 w-3.5 animate-spin" />
			{:else}
				<CheckCheck class="h-3.5 w-3.5" />
			{/if}
			{strings.notifications.markAllRead}
		</Button>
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
				{data.notificationsPage.filter === 'unread'
					? strings.notifications.emptyUnreadTitle
					: strings.notifications.emptyTitle}
			</h2>
			<p class="mt-1.5 max-w-md text-xs text-muted-foreground sm:text-sm">
				{strings.notifications.emptyDescription}
			</p>
			<Button href={resolve('/books')} class="mt-6 gap-2">
				<BookOpen class="h-4 w-4" />
				{strings.nav.catalog}
			</Button>
		</div>
	{:else}
		<ul class="space-y-2" data-slot="notifications-list">
			{#each data.notificationsPage.items as item (item.id)}
				<li>
					<a
						href={resolve(item.href as '/')}
						onclick={() => markOneRead(item)}
						data-slot="notification-item"
						data-unread={!item.readAt}
						class="group flex items-start gap-3 rounded-2xl border p-4 transition {item.readAt
							? 'border-border/60 bg-card/40 hover:border-border hover:bg-card/70'
							: 'border-primary/35 bg-primary/5 hover:border-primary/60 hover:bg-primary/10'}"
					>
						<span
							class="mt-1.5 h-2 w-2 shrink-0 rounded-full {item.readAt
								? 'bg-transparent'
								: 'bg-primary'}"
							aria-hidden="true"
						></span>
						<span class="min-w-0 flex-1">
							<span
								class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground"
							>
								<span class="font-semibold tracking-wide text-primary uppercase">
									{strings.notifications.newChapter}
								</span>
								<span class="truncate">{item.bookTitle}</span>
							</span>
							<span class="mt-1 block text-sm leading-snug font-semibold text-foreground">
								{item.chapterTitle}
							</span>
							<span class="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
								<span>{item.volumeTitle}</span>
								<span aria-hidden="true">·</span>
								<span>{formatLocalDateTime(item.createdAt, { timeZone: 'Europe/Moscow' })}</span>
								{#if !item.readAt}
									<span
										class="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary"
										>{strings.notifications.unreadBadge}</span
									>
								{/if}
							</span>
						</span>
						<ChevronRight
							class="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground"
						/>
					</a>
				</li>
			{/each}
		</ul>

		{#if data.notificationsPage.total > data.notificationsPage.pageSize}
			<PaginationBar
				totalItems={data.notificationsPage.total}
				currentPage={data.notificationsPage.page}
				pageSize={data.notificationsPage.pageSize}
				onPageChange={goToPage}
			/>
		{/if}
	{/if}
</div>
