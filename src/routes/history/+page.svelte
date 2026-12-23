<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { pageTitle } from '$lib/constants/brand';
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { db, type OfflineHistoryEntry } from '$lib/client/db';
	import { useDexie } from '$lib/client/db/useLiveQuery.svelte';
	import { historyService } from '$lib/client/services/historyService.svelte';
	import { formatHistoryDayHeading } from '$lib/client/services/historyPolicy';
	import { progressSync } from '$lib/client/services/progressSync.svelte';
	import { playChapter } from '$lib/client/services/playChapter';
	import { Button } from '$lib/components/ui/button';
	import ConfirmModal from '$lib/components/overlay/ConfirmModal.svelte';
	import { PaginationBar } from '$lib/components/ui/pagination';
	import { Progress } from '$lib/components/ui/progress';
	import { strings } from '$lib/constants/strings';
	import { History, Play, Trash2, BookOpen, CheckCircle2, Clock } from '@lucide/svelte';
	import { formatDuration } from '$lib/utils/time';
	import { bookmarkCoverAlt } from '$lib/client/bookmarks';
	import { enrichChapterEntries, type EnrichedHistoryEntry } from '$lib/client/bookmarksEnrichment';
	import BookmarkRow from '$lib/components/bookmarks/BookmarkRow.svelte';
	import BookmarkSubtitle from '$lib/components/bookmarks/BookmarkSubtitle.svelte';
	import VersionBadge from '$lib/components/bookmarks/VersionBadge.svelte';

	type EnrichedHistoryItem = EnrichedHistoryEntry & { isLegacy?: boolean };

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
					.map((p) => ({
						id: 'legacy:' + p.chapterId,
						chapterId: p.baseChapterId ?? p.chapterId,
						versionId: p.versionId ?? 'default',
						startedAt: p.updatedAt || 0,
						endedAt: p.updatedAt || 0,
						startPositionSeconds: 0,
						endPositionSeconds: p.progressSeconds,
						listenedSeconds: 0,
						isCompleted: p.isCompleted,
						broadcastId: p.broadcastId,
						broadcastLive: p.broadcastLive,
						broadcastTitle: p.broadcastTitle,
						broadcastBookTitle: p.broadcastBookTitle,
						broadcastVolumeTitle: p.broadcastVolumeTitle,
						broadcastCoverUrl: p.broadcastCoverUrl,
						broadcastHref: p.broadcastHref,
						broadcastDurationSeconds: p.broadcastDurationSeconds,
						isLegacy: true
					}));
			}

			return enrichChapterEntries(entries);
		},
		() => [] as EnrichedHistoryItem[]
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

	const totalPages = $derived(Math.max(1, Math.ceil(historyQuery.data.length / pageSize)));
	$effect(() => {
		if (currentPage > totalPages) currentPage = totalPages;
	});

	const paginatedHistory = $derived(
		historyQuery.data.slice((currentPage - 1) * pageSize, currentPage * pageSize)
	);

	const groupedHistory = $derived.by(() => {
		const groups: Array<{ heading: string; items: EnrichedHistoryItem[] }> = [];
		for (const item of paginatedHistory) {
			const heading = item.endedAt ? formatHistoryDayHeading(item.endedAt, now) : 'Ранее';
			const last = groups[groups.length - 1];
			if (last && last.heading === heading) {
				last.items.push(item);
			} else {
				groups.push({ heading, items: [item] });
			}
		}
		return groups;
	});

	function formatSessionTime(timestamp: number): string {
		if (!timestamp) return '';
		return new Date(timestamp).toLocaleTimeString('ru-RU', {
			hour: '2-digit',
			minute: '2-digit'
		});
	}

	function formatListenedDelta(seconds: number): string {
		if (!seconds || seconds < 30) return '';
		const mins = Math.round(seconds / 60);
		if (mins < 1) return '';
		if (mins < 60) return `${strings.history.listenedPrefix} ${mins} мин`;
		const h = Math.floor(mins / 60);
		const m = mins % 60;
		return m > 0
			? `${strings.history.listenedPrefix} ${h} ч ${m} мин`
			: `${strings.history.listenedPrefix} ${h} ч`;
	}

	function broadcastResumeHref(item: EnrichedHistoryItem, autoplay = false): string {
		if (!item.broadcastHref) return '#';
		const target = item.isCompleted ? 0 : Math.max(0, Math.floor(item.endPositionSeconds));
		const separator = item.broadcastHref.includes('?') ? '&' : '?';
		return `${item.broadcastHref}${separator}t=${encodeURIComponent(String(target))}${autoplay ? '&autoplay=1' : ''}`;
	}

	async function handleResume(item: EnrichedHistoryItem) {
		if (item.broadcastHref) {
			await goto(broadcastResumeHref(item, true));
			return;
		}
		if (!item.chapter) return;
		const versionId = item.versionId ?? 'default';
		const targetSeek = item.isCompleted ? 0 : item.endPositionSeconds;
		await playChapter({
			chapterId: item.chapter.id,
			versionId,
			position: targetSeek,
			chapter: item.chapter,
			volume: item.volume,
			book: item.book,
			version: item.version
		});
	}
	let isClearingHistory = $state(false);
	let clearHistoryError = $state<string | null>(null);

	function chapterHref(item: EnrichedHistoryItem): string {
		if (item.broadcastHref) return broadcastResumeHref(item);
		if (!item.book || !item.volume || !item.chapter) return '#';
		return (
			resolve(`/books/${item.book.id}/${item.volume.id}`) +
			`?chapter=${encodeURIComponent(item.chapter.id)}&version=${encodeURIComponent(item.versionId ?? 'default')}`
		);
	}

	function volumeHref(item: EnrichedHistoryItem): string {
		return item.book && item.volume ? resolve(`/books/${item.book.id}/${item.volume.id}`) : '#';
	}

	function bookHref(item: EnrichedHistoryItem): string {
		return item.book ? resolve(`/books/${item.book.id}`) + '#volumes' : '#';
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
	<div class="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
		<div class="flex items-center gap-3">
			<div
				class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary shadow-sm"
			>
				<History class="h-5 w-5" />
			</div>
			<div>
				<h1 class="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
					{strings.history.title}
				</h1>
				<p class="text-xs text-muted-foreground sm:text-sm">
					{strings.history.subtitle}
				</p>
			</div>
		</div>

		{#if historyQuery.data.length > 0}
			<Button
				variant="outline"
				size="sm"
				class="gap-1.5 self-start rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:self-auto"
				onclick={() => (isClearModalOpen = true)}
			>
				<Trash2 class="h-4 w-4" />
				<span>{strings.history.clearHistory}</span>
			</Button>
		{/if}
	</div>

	{#if historyQuery.isLoading}
		<div class="space-y-4">
			{#each Array.from({ length: 3 }, (_, k) => k) as idx (idx)}
				<div class="h-28 w-full animate-pulse rounded-2xl bg-muted/40"></div>
			{/each}
		</div>
	{:else if historyQuery.data.length === 0}
		<div
			class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-card/50 p-12 text-center backdrop-blur-xs"
		>
			<div
				class="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground"
			>
				<History class="h-8 w-8" />
			</div>
			<h2 class="text-lg font-semibold text-foreground">{strings.history.emptyTitle}</h2>
			<p class="mt-1.5 max-w-md text-xs text-muted-foreground sm:text-sm">
				{strings.history.emptyDescription}
			</p>
			<Button href={resolve('/books')} class="mt-6 gap-2">
				<BookOpen class="h-4 w-4" />
				<span>{strings.nav.catalog}</span>
			</Button>
		</div>
	{:else}
		<div class="space-y-8">
			{#each groupedHistory as group (group.heading)}
				<section class="space-y-3">
					<h2 class="text-xs font-bold tracking-wider text-muted-foreground uppercase">
						{group.heading}
					</h2>
					<div class="grid gap-3.5">
						{#each group.items as item, i (item.id)}
							{@const duration =
								item.broadcastDurationSeconds ||
								item.version?.durationSeconds ||
								item.chapter?.durationSeconds ||
								1}
							{@const progressPct = Math.min(
								100,
								Math.round((item.endPositionSeconds / duration) * 100)
							)}
							{@const isFinished = item.isCompleted || progressPct >= 95}
							{@const deltaLabel = formatListenedDelta(item.listenedSeconds)}

							<BookmarkRow
								variant="history"
								href={chapterHref(item)}
								title={item.broadcastTitle ?? item.chapter?.title ?? strings.player.chapterFallback}
								coverSrc={item.broadcastCoverUrl || item.volume?.coverUrl || item.book?.coverUrl}
								blurhash={item.volume?.blurhash || item.book?.blurhash}
								coverAlt={bookmarkCoverAlt(item)}
								eager={i < 2}
							>
								{#snippet badges()}
									{#if isFinished}
										<span
											class="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-500"
										>
											<CheckCircle2 class="h-3 w-3" />
											<span>{strings.history.completed}</span>
										</span>
									{:else}
										<span
											class="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary"
										>
											<Clock class="h-3 w-3" />
											<span>{progressPct}%</span>
										</span>
									{/if}

									{#if item.broadcastId}
										<span
											class="inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-2 py-0.5 text-xs font-semibold text-violet-500"
											>{item.broadcastLive
												? strings.broadcasts.statusLiveShort
												: strings.broadcasts.statusReplayShort}</span
										>
									{/if}
									{#if item.endedAt}
										<span class="font-mono text-xs text-muted-foreground">
											{formatSessionTime(item.endedAt)}
										</span>
									{/if}
									{#if deltaLabel}
										<span
											title={strings.history.listenedHint}
											class="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
										>
											{deltaLabel}
										</span>
									{/if}
									<VersionBadge
										versionId={item.versionId}
										hasMultipleVersions={item.hasMultipleVersions}
										class="text-xxs items-center"
									/>
								{/snippet}
								{#snippet subtitle()}
									<BookmarkSubtitle
										broadcastId={item.broadcastId}
										broadcastBookTitle={item.broadcastBookTitle}
										broadcastVolumeTitle={item.broadcastVolumeTitle}
										bookTitle={item.book?.title}
										volumeTitle={item.volume?.title}
										bookHref={bookHref(item)}
										volumeHref={volumeHref(item)}
									/>
								{/snippet}
								{#snippet actions()}
									<Button
										size="sm"
										class="gap-1.5 rounded-xl font-medium"
										onclick={() => handleResume(item)}
									>
										<Play class="h-3.5 w-3.5 fill-current" />
										<span>{strings.history.resume}</span>
									</Button>
								{/snippet}
								<div class="w-full space-y-1 pt-0.5">
									<Progress
										value={progressPct}
										aria-label={strings.history.progressAria(
											item.broadcastTitle ?? item.chapter?.title ?? strings.player.chapterFallback
										)}
										class="h-1.5 w-full"
									/>
									<div class="text-xxs flex w-full justify-between text-muted-foreground">
										<span>{formatDuration(item.endPositionSeconds)}</span>
										<span>{formatDuration(duration)}</span>
									</div>
								</div>
							</BookmarkRow>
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

<!-- Clear History Confirm Dialog -->
<ConfirmModal
	bind:open={isClearModalOpen}
	title={strings.history.clearConfirmTitle}
	description="Журнал сессий будет очищен. Сохранённые позиции в главах останутся, если не отметить пункт ниже."
	confirmLabel={strings.history.clearHistory}
	cancelLabel={strings.common.cancel}
	confirming={isClearingHistory}
	destructive
	onConfirm={confirmClearHistory}
	onCancel={() => (isClearModalOpen = false)}
>
	<label class="flex cursor-pointer items-center gap-2.5 py-1 text-xs text-muted-foreground">
		<input
			type="checkbox"
			bind:checked={alsoClearProgress}
			class="h-4 w-4 rounded border-input accent-destructive"
		/>
		<span>Также сбросить прогресс прослушивания всех глав</span>
	</label>
	{#if clearHistoryError}
		<p class="mt-2 text-sm text-destructive">{clearHistoryError}</p>
	{/if}
</ConfirmModal>
