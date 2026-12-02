<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { audioStore } from '$lib/audio-store.svelte';
	import type { Track } from '$lib/html-audio.js';
	import {
		db,
		type OfflineHistoryEntry,
		type OfflineChapter,
		type OfflineVolume,
		type OfflineBook
	} from '$lib/client/db';
	import { useDexie } from '$lib/client/db/useLiveQuery.svelte';
	import { historyService } from '$lib/client/services/historyService.svelte';
	import { formatHistoryDayHeading } from '$lib/client/services/historyPolicy';
	import { progressSync } from '$lib/client/services/progressSync.svelte';
	import { syncService } from '$lib/client/services/syncService';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import ConfirmModal from '$lib/components/overlay/ConfirmModal.svelte';
	import { PaginationBar } from '$lib/components/ui/pagination';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import { Progress } from '$lib/components/ui/progress';
	import { strings } from '$lib/constants/strings';
	import { History, Play, Trash2, BookOpen, CheckCircle2, Clock } from '@lucide/svelte';
	import { formatDuration } from '$lib/utils/time';
	import { formatVolumeLabel } from '$lib/utils/format';

	interface EnrichedHistoryItem extends OfflineHistoryEntry {
		chapter?: OfflineChapter;
		volume?: OfflineVolume;
		book?: OfflineBook;
		version?: import('$lib/client/db').OfflineChapterAudioVersion;
		hasMultipleVersions?: boolean;
		isLegacy?: boolean;
	}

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

			const versionRows = await db.chapterAudioVersions.toArray();
			const alternativeChapterIds = [
				...new Set(
					versionRows
						.filter((version) => version.versionId !== 'default')
						.map((version) => version.chapterId)
				)
			];
			const alternativeChapters = await db.chapters.bulkGet(alternativeChapterIds);
			const alternativeVolumeIds = new Set(
				alternativeChapters.filter(Boolean).map((chapter) => chapter!.volumeId)
			);
			const enriched: EnrichedHistoryItem[] = await Promise.all(
				entries.map(async (entry) => {
					const chapter = await db.chapters.get(entry.chapterId);
					const volume = chapter ? await db.volumes.get(chapter.volumeId) : undefined;
					const book = volume ? await db.books.get(volume.bookId) : undefined;
					const version = versionRows.find(
						(v) => v.chapterId === entry.chapterId && v.versionId === (entry.versionId ?? 'default')
					);
					return {
						...entry,
						chapter,
						volume,
						book,
						version,
						hasMultipleVersions: volume ? alternativeVolumeIds.has(volume.id) : false
					};
				})
			);
			return enriched;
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
		if (mins < 60) return `+${mins} мин`;
		const h = Math.floor(mins / 60);
		const m = mins % 60;
		return m > 0 ? `+${h} ч ${m} мин` : `+${h} ч`;
	}

	async function handleResume(item: EnrichedHistoryItem) {
		if (item.broadcastHref) {
			await goto(item.broadcastHref + '?t=' + encodeURIComponent(String(item.endPositionSeconds)));
			return;
		}
		if (!item.chapter) return;
		const versionId = item.versionId ?? 'default';
		const targetSeek = item.isCompleted ? 0 : item.endPositionSeconds;
		const currentVersion =
			typeof audioStore.currentTrack?.versionId === 'string'
				? audioStore.currentTrack.versionId
				: 'default';
		if (
			audioStore.currentTrack?.id === item.chapter.id &&
			!audioStore.currentTrack.broadcastId &&
			currentVersion === versionId
		) {
			audioStore.seek(targetSeek);
			if (!audioStore.isPlaying) audioStore.play();
			return;
		}

		if (versionId !== 'default') {
			let version = item.version;
			if (!version && item.book?.id) {
				await syncService.syncBookDetails(item.book.id);
				version = await db.chapterAudioVersions
					.where({ chapterId: item.chapter.id, versionId })
					.first();
			}
			if (!version) return;
			audioStore.setQueueAndPlay(
				[
					{
						id: item.chapter.id,
						title: version.title,
						url: version.audioUrl,
						duration: version.durationSeconds,
						versionId,
						album: item.volume?.title || formatVolumeLabel(item.volume),
						artist: item.book?.title || 'Hedgehog',
						artwork: item.volume?.coverUrl || item.book?.coverUrl,
						blurhash: item.volume?.blurhash || item.book?.blurhash,
						bookId: item.book?.id,
						volumeId: item.volume?.id,
						startTime: targetSeek
					}
				],
				0
			);
			return;
		}

		const volumeId = item.chapter.volumeId;
		const allChapters = await db.chapters
			.where('volumeId')
			.equals(volumeId)
			.sortBy('chapterNumber');

		const tracks: Track[] = allChapters.map((ch) => ({
			id: ch.id,
			title: ch.title,
			url: ch.audioUrl,
			duration: ch.durationSeconds,
			versionId: 'default',
			album: item.volume?.title || formatVolumeLabel(item.volume),
			artist: item.book?.title || 'Hedgehog',
			artwork: item.volume?.coverUrl || item.book?.coverUrl,
			blurhash: item.volume?.blurhash || item.book?.blurhash,
			bookId: item.book?.id,
			volumeId: item.volume?.id
		}));

		const startIndex = tracks.findIndex((t) => t.id === item.chapterId);
		if (startIndex !== -1) {
			tracks[startIndex] = { ...tracks[startIndex], startTime: targetSeek };
			audioStore.setQueueAndPlay(tracks, startIndex);
		}
	}

	let isClearingHistory = $state(false);
	let clearHistoryError = $state<string | null>(null);

	function chapterHref(item: EnrichedHistoryItem): string {
		if (item.broadcastHref) return item.broadcastHref;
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
	<title>{strings.history.title} | Hedgehog X</title>
	<meta name="description" content="Журнал сессий прослушивания аудиокниг." />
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
					Журнал прослушивания по сессиям. Каждое возвращение к главе сохраняется отдельной записью.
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

							<Card.Root
								class="group overflow-hidden border-border/60 bg-card/60 transition-all duration-200 hover:border-border hover:shadow-md"
							>
								<div class="flex items-start gap-3.5 p-4 sm:gap-4">
									{#if item.broadcastCoverUrl || item.volume?.coverUrl || item.book?.coverUrl}
										<a href={chapterHref(item)} aria-label="Перейти к главе" class="shrink-0">
											<BlurhashImage
												src={item.broadcastCoverUrl || item.volume?.coverUrl || item.book?.coverUrl}
												blurhash={item.volume?.blurhash || item.book?.blurhash}
												alt={item.volume?.title || item.chapter?.title || 'Cover'}
												width={56}
												height={96}
												loading={i < 2 ? 'eager' : 'lazy'}
												class="aspect-[7/10] w-14 rounded-lg shadow-sm sm:w-16"
											/>
										</a>
									{:else}
										<div
											class="flex aspect-[7/10] w-14 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground sm:w-16"
										>
											<BookOpen class="h-6 w-6" />
										</div>
									{/if}

									<div class="flex min-w-0 flex-1 flex-col gap-2.5">
										<div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
											<div class="min-w-0 flex-1 space-y-1">
												<div class="flex flex-wrap items-center gap-2">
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
															>{item.broadcastLive ? 'Трансляция' : 'Replay'}</span
														>
													{/if}
													{#if item.endedAt}
														<span class="font-mono text-xs text-muted-foreground">
															{formatSessionTime(item.endedAt)}
														</span>
													{/if}
													{#if deltaLabel}
														<span
															class="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
														>
															{deltaLabel}
														</span>
													{/if}
													{#if (item.versionId ?? 'default') !== 'default' || item.hasMultipleVersions}
														<span
															class="text-xxs inline-flex items-center rounded-md border px-2 py-0.5 font-semibold {item.versionId ===
																'default' || !item.versionId
																? 'border-primary/30 bg-primary/10 text-primary'
																: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'}"
															>{item.versionId === 'default' || !item.versionId
																? 'Новая версия'
																: 'Старая версия'}</span
														>
													{/if}
												</div>

												<div>
													<h3 class="truncate text-base font-semibold text-foreground">
														<a href={chapterHref(item)} class="hover:underline">
															{item.broadcastTitle ??
																item.chapter?.title ??
																strings.player.chapterFallback}
														</a>
													</h3>
													<p class="truncate text-xs text-muted-foreground">
														{#if item.broadcastId}
															<span
																>{item.broadcastBookTitle ??
																	item.book?.title ??
																	'HEDGEHOG.INC'}{#if item.broadcastVolumeTitle}
																	· {item.broadcastVolumeTitle}{/if}</span
															>
														{:else if item.book?.title}
															<a
																href={bookHref(item)}
																class="hover:text-foreground hover:underline"
															>
																{item.book.title}
															</a>
															{#if item.volume?.title}
																<span> &bull; </span>
																<a
																	href={volumeHref(item)}
																	class="hover:text-foreground hover:underline"
																>
																	{item.volume.title}
																</a>
															{/if}
														{:else if item.volume?.title}
															<a
																href={volumeHref(item)}
																class="hover:text-foreground hover:underline"
															>
																{item.volume.title}
															</a>
														{/if}
													</p>
												</div>
											</div>

											<div class="shrink-0 pt-1 sm:pt-0">
												<Button
													size="sm"
													class="gap-1.5 rounded-xl font-medium"
													onclick={() => handleResume(item)}
												>
													<Play class="h-3.5 w-3.5 fill-current" />
													<span>{strings.history.resume}</span>
												</Button>
											</div>
										</div>

										<div class="w-full space-y-1 pt-0.5">
											<Progress value={progressPct} class="h-1.5 w-full" />
											<div class="text-xxs flex w-full justify-between text-muted-foreground">
												<span>{formatDuration(item.endPositionSeconds)}</span>
												<span>{formatDuration(duration)}</span>
											</div>
										</div>
									</div>
								</div>
							</Card.Root>
						{/each}
					</div>
				</section>
			{/each}
		</div>

		{#if historyQuery.data.length > 0}
			<PaginationBar totalItems={historyQuery.data.length} bind:currentPage bind:pageSize />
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
