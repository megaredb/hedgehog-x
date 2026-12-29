<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { db, useDexie, type OfflineHistoryEntry } from '$lib/features/offline-db';
	import {
		historyService,
		formatHistoryDayHeading,
		progressSync,
		playChapter
	} from '$lib/features/services';
	import { Button } from '$lib/shared/ui/button';
	import {
		Empty,
		EmptyDescription,
		EmptyHeader,
		EmptyMedia,
		EmptyTitle
	} from '$lib/shared/ui/empty';
	import { PaginationBar } from '$lib/shared/ui/pagination';
	import { pageTitle } from '$lib/shared/constants';
	import { formatDuration, pluralRu } from '$lib/shared/lib/utils';
	import { History, Trash2 } from '@lucide/svelte';
	import { enrichChapterEntries } from '$lib/features/client';
	import { strings } from '$lib/shared/constants';
	import {
		BookmarkListSkeleton,
		BookmarkPageHeader,
		HistoryClearModal,
		HistoryEntryCard,
		broadcastResumeHref,
		chapterLinkPath,
		chapterLinkQuery,
		groupHistoryByDay,
		historyResumePosition,
		legacyProgressToHistory,
		paginateItems,
		totalPagesFor,
		type HistoryViewEntry
	} from '$lib/features/bookmarks/ui/bookmark-parts';

	const historyQuery = useDexie(
		async () => {
			let entries: Array<OfflineHistoryEntry & { isLegacy?: boolean }> = await db.history
				.orderBy('endedAt')
				.reverse()
				.toArray();

			// Graceful fallback for existing users who haven't recorded v7 sessions yet.
			if (entries.length === 0) {
				const legacyProgress = await db.progress.toArray();
				entries = legacyProgress
					.filter((p) => p.progressSeconds > 0 || p.isCompleted)
					.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
					.map(legacyProgressToHistory);
			}

			return enrichChapterEntries(entries);
		},
		() => [] as HistoryViewEntry[]
	);

	let isClearModalOpen = $state(false);
	let alsoClearProgress = $state(false);
	let currentPage = $state(1);
	let pageSize = $state(12);
	let now = $state(Date.now());

	onMount(() => {
		const interval = setInterval(() => (now = Date.now()), 60_000);
		return () => clearInterval(interval);
	});

	const totalPages = $derived(totalPagesFor(historyQuery.data.length, pageSize));
	const totalListenedSeconds = $derived(
		historyQuery.data.reduce((sum, item) => sum + (item.listenedSeconds ?? 0), 0)
	);
	$effect(() => {
		if (currentPage > totalPages) currentPage = totalPages;
	});

	const paginatedHistory = $derived(paginateItems(historyQuery.data, currentPage, pageSize));
	const groupedHistory = $derived(
		groupHistoryByDay(paginatedHistory, (timestamp) => formatHistoryDayHeading(timestamp, now))
	);

	async function handleResume(item: HistoryViewEntry) {
		if (item.broadcastHref) {
			await goto(broadcastResumeHref(item, true));
			return;
		}
		if (!item.chapter) return;
		const versionId = item.versionId ?? 'default';
		await playChapter({
			chapterId: item.chapter.id,
			versionId,
			position: historyResumePosition(item),
			chapter: item.chapter,
			volume: item.volume,
			book: item.book,
			version: item.version
		});
	}

	let isClearingHistory = $state(false);
	let clearHistoryError = $state<string | null>(null);

	function chapterHref(item: HistoryViewEntry): string {
		if (item.broadcastHref) return broadcastResumeHref(item);
		const path = chapterLinkPath(item);
		return path ? resolve(path) + chapterLinkQuery(item) : '#';
	}

	async function confirmClearHistory() {
		isClearingHistory = true;
		clearHistoryError = null;
		try {
			const historyCleared = await historyService.clearAllHistory();
			const progressCleared = alsoClearProgress ? await progressSync.clearAllProgress() : true;
			if (historyCleared && progressCleared) {
				isClearModalOpen = false;
				alsoClearProgress = false;
			} else {
				clearHistoryError = 'Не удалось очистить историю. Проверьте соединение и попробуйте снова.';
			}
		} finally {
			isClearingHistory = false;
		}
	}
</script>

<svelte:head>
	<title>{pageTitle(strings.history.title)}</title>
	<meta name="description" content={strings.history.metaDescription} />
</svelte:head>

<div class="layout-content mx-auto max-w-5xl py-6 md:py-10">
	<BookmarkPageHeader title={strings.history.title} subtitle={strings.history.subtitle}>
		{#snippet icon()}
			<History class="h-5 w-5" />
		{/snippet}
		{#snippet actions()}
			{#if historyQuery.data.length > 0}
				<Button
					variant="outline"
					size="sm"
					class="gap-1.5 self-start text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:self-auto"
					onclick={() => (isClearModalOpen = true)}
				>
					<Trash2 class="h-4 w-4" />
					<span>{strings.history.clearHistory}</span>
				</Button>
			{/if}
		{/snippet}
	</BookmarkPageHeader>

	{#if historyQuery.isLoading}
		<BookmarkListSkeleton />
	{:else if historyQuery.data.length === 0}
		<div data-guide="history-empty">
			<Empty>
				<EmptyMedia variant="icon"><History class="h-8 w-8" aria-hidden="true" /></EmptyMedia>
				<EmptyHeader>
					<EmptyTitle>{strings.history.emptyTitle}</EmptyTitle>
					<EmptyDescription>{strings.history.emptyDescription}</EmptyDescription>
				</EmptyHeader>
			</Empty>
		</div>
	{:else}
		<p
			data-slot="history-summary"
			class="mb-5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground"
		>
			<span class="font-semibold text-foreground tabular-nums">{historyQuery.data.length}</span>
			<span>{pluralRu(historyQuery.data.length, ...strings.history.entryForms)}</span>
			{#if totalListenedSeconds > 0}
				<span aria-hidden="true">·</span>
				<span class="font-mono tabular-nums">{formatDuration(totalListenedSeconds)}</span>
			{/if}
		</p>
		<div class="space-y-8">
			{#each groupedHistory as group (group.heading)}
				<section class="space-y-3">
					<div class="flex items-baseline gap-2">
						<h2 class="text-xs font-bold tracking-wider text-muted-foreground uppercase">
							{group.heading}
						</h2>
						<span
							class="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground tabular-nums"
						>
							{group.items.length}
						</span>
					</div>
					<div class="grid gap-3.5">
						{#each group.items as item, i (item.id)}
							<HistoryEntryCard
								{item}
								href={chapterHref(item)}
								eager={i < 2}
								onResume={() => handleResume(item)}
							/>
						{/each}
					</div>
				</section>
			{/each}
		</div>

		{#if historyQuery.data.length > 0}
			<PaginationBar totalItems={historyQuery.data.length} bind:page={currentPage} bind:pageSize />
		{/if}
	{/if}
</div>

<HistoryClearModal
	bind:open={isClearModalOpen}
	bind:alsoClearProgress
	clearing={isClearingHistory}
	error={clearHistoryError}
	onConfirm={confirmClearHistory}
	onCancel={() => (isClearModalOpen = false)}
/>
