<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { pageTitle } from '$lib/constants/brand';
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { useDownloads } from '$lib/client/downloads/downloadManager.svelte';
	import { db } from '$lib/client/db';
	import { useDexie } from '$lib/client/db/useLiveQuery.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Progress } from '$lib/components/ui/progress';
	import { Trash2, XCircle, HardDriveDownload, Clock, Radio, MessageCircle } from '@lucide/svelte';
	import * as Accordion from '$lib/components/ui/accordion';
	import { Item } from '$lib/components/ui/item';
	import { Empty } from '$lib/components/ui/empty';
	import { PaginationBar } from '$lib/components/ui/pagination';
	import ConfirmModal from '$lib/components/overlay/ConfirmModal.svelte';
	import BroadcastReplayOfflinePanel from '$lib/components/broadcasts/BroadcastReplayOfflinePanel.svelte';
	import {
		cacheBroadcastReplayPageForOffline,
		fetchBroadcastReplaySnapshot
	} from '$lib/client/downloads/broadcastReplayService';
	import type { BroadcastReplayOfflineUi } from '$lib/client/downloads/replayOfflineUi';
	import { resolve } from '$app/paths';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { formatBytes, formatVolumeLabel } from '$lib/utils/format';
	import { strings } from '$lib/constants/strings';
	import type { OfflineDownload } from '$lib/client/db';

	let { data } = $props();
	const manager = useDownloads();
	const replayChapterIds = $derived(new Set(data.replayChapterIds ?? []));
	const replayChatChapterIds = $derived(new Set(data.replayChatChapterIds ?? []));

	const volumesQuery = useDexie(
		() => db.volumes.toArray(),
		() => [],
		() => []
	);
	const volumesMap = $derived(new SvelteMap(volumesQuery.data.map((v) => [v.id, v])));
	const booksQuery = useDexie(
		() => db.books.toArray(),
		() => [],
		() => []
	);
	const booksMap = $derived(new SvelteMap(booksQuery.data.map((book) => [book.id, book])));
	const audioVersionsQuery = useDexie(
		() => db.chapterAudioVersions.toArray(),
		() => [],
		() => []
	);
	const chaptersQuery = useDexie(
		() => db.chapters.toArray(),
		() => [],
		() => []
	);
	const broadcastChatsQuery = useDexie(
		() => db.broadcastChats.toArray(),
		() => [],
		() => []
	);
	const broadcastReplaysQuery = useDexie(
		() => db.broadcastReplays.toArray(),
		() => [],
		() => []
	);
	const broadcastReplaysMap = $derived(
		new SvelteMap(broadcastReplaysQuery.data.map((snapshot) => [snapshot.broadcastId, snapshot]))
	);
	const replayDownloads = $derived(manager.replayDownloads);
	let replayBusyId = $state<string | null>(null);
	const replayErrors = $state<Record<string, string>>({});
	function replayErrorMessage(err: unknown, fallback: string): string {
		if (err instanceof Error) {
			const message = err.message.trim();
			if (
				message &&
				!/failed to fetch|networkerror|network request failed|load failed/i.test(message)
			) {
				return message;
			}
		}
		return fallback;
	}
	async function updateReplayOffline(download: OfflineDownload) {
		const broadcastId = download.broadcastId;
		if (!broadcastId || replayBusyId) return;
		replayBusyId = broadcastId;
		replayErrors[broadcastId] = '';
		try {
			const snapshot = await fetchBroadcastReplaySnapshot(broadcastId);
			await manager.enqueueBroadcastReplayDownload(snapshot);
			await cacheBroadcastReplayPageForOffline(broadcastId);
		} catch (err) {
			replayErrors[broadcastId] = replayErrorMessage(
				err,
				strings.broadcasts.replayOfflineDownloadFailed
			);
		} finally {
			replayBusyId = null;
		}
	}
	async function resumeReplayOffline(download: OfflineDownload) {
		const broadcastId = download.broadcastId;
		if (!broadcastId) return;
		replayErrors[broadcastId] = '';
		try {
			await manager.retryBroadcastReplayDownload(broadcastId);
		} catch (err) {
			replayErrors[broadcastId] = replayErrorMessage(
				err,
				strings.broadcasts.replayOfflineResumeFailed
			);
		}
	}
	async function cancelReplayOffline(download: OfflineDownload) {
		const broadcastId = download.broadcastId;
		if (!broadcastId) return;
		try {
			await manager.cancelBroadcastReplayDownload(broadcastId);
		} catch (err) {
			replayErrors[broadcastId] = replayErrorMessage(
				err,
				strings.broadcasts.replayOfflineResumeFailed
			);
		}
	}
	async function deleteReplayOffline(download: OfflineDownload) {
		const broadcastId = download.broadcastId;
		if (!broadcastId || replayBusyId) return;
		replayBusyId = broadcastId;
		try {
			await manager.deleteBroadcastReplayDownload(broadcastId);
			replayErrors[broadcastId] = '';
		} catch (err) {
			replayErrors[broadcastId] = replayErrorMessage(
				err,
				strings.broadcasts.replayOfflineDeleteFailed
			);
		} finally {
			replayBusyId = null;
		}
	}
	function replayOfflineUi(download: OfflineDownload): BroadcastReplayOfflineUi {
		const broadcastId = download.broadcastId ?? '';
		return {
			snapshot: broadcastReplaysMap.get(broadcastId) ?? null,
			download,
			progress: manager.getProgress(download.chapterId),
			error: replayErrors[broadcastId] ?? '',
			busy: replayBusyId === broadcastId,
			onDownload: () => updateReplayOffline(download),
			onUpdate: () => updateReplayOffline(download),
			onResume: () => resumeReplayOffline(download),
			onCancel: () => cancelReplayOffline(download),
			onDelete: () => deleteReplayOffline(download)
		};
	}
	const broadcastChatChapterIds = $derived(
		new Set(broadcastChatsQuery.data.map((chat) => chat.chapterId))
	);
	const alternativeVolumeIds = $derived(
		new Set(
			audioVersionsQuery.data
				.filter((version) => version.versionId !== 'default')
				.map((version) => chaptersQuery.data.find((chapter) => chapter.id === version.chapterId))
				.filter((chapter): chapter is NonNullable<typeof chapter> => Boolean(chapter))
				.map((chapter) => chapter.volumeId)
		)
	);
	function hasMultipleVersions(volumeId: string): boolean {
		return alternativeVolumeIds.has(volumeId);
	}

	const activeGroups = $derived.by(() => {
		const groups = new SvelteMap<
			string,
			{ volumeId: string; versionId: string; items: typeof manager.queuedChapters }
		>();

		// Add active downloads first
		const add = (ch: (typeof manager.queuedChapters)[number]) => {
			const volumeId = ch.download.volumeId || ch.chapter.volumeId;
			const versionId = ch.download.versionId ?? 'default';
			const key = volumeId + ':' + versionId;
			if (!groups.has(key)) groups.set(key, { volumeId, versionId, items: [] });
			groups.get(key)!.items.push(ch);
		};

		for (const ch of manager.downloadingChapters) add(ch);
		for (const ch of manager.queuedChapters) add(ch);

		return Array.from(groups.values()).map((group) => {
			const volume = volumesMap.get(group.volumeId);
			return { ...group, volume, book: volume ? booksMap.get(volume.bookId) : undefined };
		});
	});

	const downloadedGroups = $derived.by(() => {
		const groups = new SvelteMap<
			string,
			{ volumeId: string; versionId: string; items: typeof manager.downloadedChapters }
		>();

		for (const ch of manager.downloadedChapters) {
			const volumeId = ch.download.volumeId || ch.chapter.volumeId;
			const versionId = ch.download.versionId ?? 'default';
			const key = volumeId + ':' + versionId;
			if (!groups.has(key)) groups.set(key, { volumeId, versionId, items: [] });
			groups.get(key)!.items.push(ch);
		}

		return Array.from(groups.values()).map((group) => {
			const volume = volumesMap.get(group.volumeId);
			return { ...group, volume, book: volume ? booksMap.get(volume.bookId) : undefined };
		});
	});

	function downloadedVersionsForVolume(volumeId: string): number {
		return new Set(
			downloadedGroups
				.filter((group) => group.volumeId === volumeId)
				.map((group) => group.versionId)
		).size;
	}

	function groupTotalBytes(
		items: Array<{ chapter: { audioSizeBytes?: number | null }; download: OfflineDownload }>
	): number {
		return items.reduce((sum, { chapter, download }) => {
			const stats = manager.getProgress(download.chapterId);
			const bytes = stats.totalBytes || download.totalBytes || chapter.audioSizeBytes || 0;
			return sum + bytes;
		}, 0);
	}

	const totalSavedBytes = $derived(
		downloadedGroups.reduce((sum, group) => sum + groupTotalBytes(group.items), 0) +
			replayDownloads.reduce(
				(sum, download) =>
					sum + (download.totalBytes || manager.getProgress(download.chapterId).totalBytes || 0),
				0
			)
	);

	let downloadedPage = $state(1);
	let downloadedPageSize = $state(5);

	const paginatedDownloadedGroups = $derived(
		downloadedGroups.slice(
			(downloadedPage - 1) * downloadedPageSize,
			downloadedPage * downloadedPageSize
		)
	);

	$effect(() => {
		const totalPages = Math.max(1, Math.ceil(downloadedGroups.length / downloadedPageSize));
		if (downloadedPage > totalPages) downloadedPage = totalPages;
	});

	type DeleteTargetItem = { chapterId: string; audioUrl?: string };
	let deleteTarget = $state<{
		items: DeleteTargetItem[];
		title: string;
		description: string;
	} | null>(null);
	let isDeleteModalOpen = $state(false);
	let isDeleting = $state(false);

	function openDeleteDialog(items: DeleteTargetItem[], title: string, description: string) {
		deleteTarget = { items, title, description };
		isDeleteModalOpen = true;
	}

	function closeDeleteDialog() {
		if (isDeleting) return;
		isDeleteModalOpen = false;
		deleteTarget = null;
	}

	async function confirmDelete() {
		if (!deleteTarget) return;
		isDeleting = true;
		try {
			for (const item of deleteTarget.items) {
				await manager.deleteDownload(item.chapterId, item.audioUrl);
			}
		} finally {
			isDeleting = false;
			isDeleteModalOpen = false;
			deleteTarget = null;
		}
	}

	function openDeleteAllDialog() {
		const items = downloadedGroups.flatMap((group) =>
			group.items.map(({ download }) => ({
				chapterId: download.chapterId,
				audioUrl: download.audioUrl
			}))
		);
		if (items.length === 0) return;
		openDeleteDialog(
			items,
			strings.downloads.deleteAllTitle,
			strings.downloads.deleteAllDesc(items.length)
		);
	}
</script>

{#snippet replayBadge(download: OfflineDownload, hasChat: boolean)}
	{@const chapterId = download.baseChapterId ?? download.chapterId}
	{#if replayChapterIds.has(chapterId)}
		<span
			class="ml-2 inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-violet-500"
			title={hasChat ? strings.downloads.replayWithChatTitle : strings.downloads.replayOfflineTitle}
		>
			<Radio class="h-3 w-3" />
			replay
			{#if hasChat}<MessageCircle class="h-3 w-3" />{/if}
		</span>
	{/if}
{/snippet}

<svelte:head>
	<title>{pageTitle(strings.downloads.pageTitle)}</title>
	<meta name="description" content={strings.downloads.metaDescription} />
</svelte:head>

<div class="layout-content py-6 md:py-10">
	<div class="mb-2 flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-3">
			<HardDriveDownload class="h-8 w-8 text-primary" />
			<h1 class="text-3xl font-bold tracking-tight">{strings.downloads.heading}</h1>
		</div>
		{#if totalSavedBytes > 0}
			<span
				class="inline-flex items-center rounded-xl border border-border/60 bg-card px-3 py-1.5 text-xs font-semibold text-foreground"
			>
				{strings.downloads.usedOnDevice(formatBytes(totalSavedBytes))}
			</span>
		{/if}
	</div>
	<p class="mb-3 text-muted-foreground">
		{strings.downloads.subtitle}
	</p>
	<p
		class="mb-8 rounded-xl border border-border/60 bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground"
	>
		{strings.downloads.domainNotice}
	</p>

	<!-- Active download queue -->
	{#if activeGroups.length > 0}
		<section class="mb-10">
			<div class="mb-4 flex flex-wrap items-center justify-between gap-4">
				<h2 class="text-xl font-semibold">{strings.downloads.activeQueueHeading}</h2>
				{#if activeGroups.length > 0}
					<Button
						variant="ghost"
						size="sm"
						class="text-destructive hover:bg-destructive/10 hover:text-destructive"
						onclick={() => manager.cancelAllQueued()}
					>
						<XCircle class="mr-2 h-4 w-4" />
						{strings.downloads.clearQueueBtn}
					</Button>
				{/if}
			</div>

			{#if activeGroups.length === 0}
				<Empty class="border">
					<h3 class="text-lg font-semibold">{strings.downloads.queueEmptyTitle}</h3>
					<p class="mt-2 text-sm text-muted-foreground">
						{strings.downloads.queueEmptyDesc}
					</p>
				</Empty>
			{:else}
				<Accordion.Root type="multiple" class="w-full rounded-xl border bg-card shadow-sm">
					{#each activeGroups as group (group.volumeId + ':' + group.versionId)}
						<Accordion.Item value={`${group.volumeId}:${group.versionId}`}>
							<div class="flex items-center gap-2 px-4 py-3">
								<div class="flex min-w-0 flex-1 items-center gap-4">
									{#if group.volume?.coverUrl}
										<a
											href={`/books/${group.volume.bookId}/${group.volume.id}`}
											aria-label={strings.downloads.goToVolumeAria}
										>
											<BlurhashImage
												src={group.volume.coverUrl}
												blurhash={group.volume.blurhash}
												alt={strings.downloads.coverAlt}
												class="aspect-[7/10] w-10 rounded-md shadow-sm"
											/>
										</a>
									{/if}
									<div class="min-w-0 flex-1 text-left">
										<a
											href={group.volume
												? resolve(`/books/${group.volume.bookId}/${group.volume.id}`)
												: '#'}
											class="block w-fit max-w-full truncate text-base font-semibold text-foreground hover:underline"
											onclick={(e) => e.stopPropagation()}
										>
											{group.volume?.title || strings.downloads.volumeFallback(group.volumeId)}
										</a>
										{#if group.book}
											<a
												href={`/books/${group.book.id}#volumes`}
												onclick={(e) => e.stopPropagation()}
												class="mt-0.5 block w-fit max-w-full truncate text-[11px] text-muted-foreground hover:text-foreground hover:underline"
											>
												{group.book.title}
											</a>
										{/if}
										<p class="mt-0.5 text-xs text-muted-foreground">
											{strings.downloads.inQueueCount(group.items.length)}
											{#if groupTotalBytes(group.items) > 0}
												· ~{formatBytes(groupTotalBytes(group.items))}
											{/if}
										</p>
										{#if group.versionId !== 'default' || hasMultipleVersions(group.volumeId)}
											<span
												class="mt-1 inline-flex w-fit rounded-md border px-2 py-0.5 text-[11px] font-semibold {group.versionId ===
												'default'
													? 'border-primary/30 bg-primary/10 text-primary'
													: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'}"
											>
												{group.versionId === 'default'
													? strings.books.newVersionLabel
													: strings.books.oldVersionLabel}
											</span>
										{/if}
									</div>
								</div>
								<Accordion.Trigger
									class="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
									title={strings.downloads.showChaptersTitle}
									aria-label={strings.downloads.showChaptersTitle}
								>
									<span class="hidden sm:inline">{strings.downloads.chaptersShort}</span>
								</Accordion.Trigger>
							</div>
							<Accordion.Content class="border-t bg-muted/5 p-3 pt-2">
								<div class="mt-1 flex flex-col gap-2">
									{#each group.items as { chapter, download } (download.chapterId)}
										{@const hasBroadcastChat =
											broadcastChatChapterIds.has(download.chapterId) ||
											broadcastChatChapterIds.has(download.baseChapterId ?? '')}
										<Item
											class="flex items-center justify-between rounded-lg border bg-background p-3 transition-colors hover:bg-muted/10"
										>
											<div class="min-w-0 flex-1 pr-4">
												<a
													href={`/books/${group.book?.id ?? group.volume?.bookId}/${group.volumeId}?chapter=${encodeURIComponent(download.baseChapterId ?? chapter.id)}&version=${encodeURIComponent(download.versionId ?? 'default')}`}
													class="inline-block w-fit max-w-full truncate text-sm font-medium hover:text-primary hover:underline"
													>{download.title || chapter.title}</a
												>{@render replayBadge(
													download,
													hasBroadcastChat ||
														replayChatChapterIds.has(download.baseChapterId ?? download.chapterId)
												)}
												{#if download.status === 'downloading'}
													{@const stats = manager.getProgress(download.chapterId)}
													<div class="mt-1.5 flex items-center gap-3">
														<Progress value={stats.percentage} class="h-1.5 flex-1" />
														<span class="w-12 text-right font-mono text-xs text-primary">
															{stats.percentage}%
														</span>
													</div>
												{:else}
													<p class="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
														<Clock class="h-3.5 w-3.5" />
														{strings.downloads.inQueueStatus}
													</p>
												{/if}
											</div>
											<Button
												variant="ghost"
												size="icon"
												class="shrink-0 text-muted-foreground hover:text-destructive"
												title={strings.downloads.cancelChapterTitle}
												onclick={() => manager.cancelDownload(download.chapterId)}
											>
												<XCircle class="h-4.5 w-4.5" />
											</Button>
										</Item>
									{/each}
								</div>
								<div class="mt-3 flex justify-end border-t border-border/50 pt-3">
									<Button
										variant="outline"
										size="sm"
										class="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
										onclick={() => manager.cancelVolumeVersion(group.volumeId, group.versionId)}
									>
										<XCircle class="h-4 w-4" />
										{strings.downloads.cancelVolumeBtn}
									</Button>
								</div>
							</Accordion.Content>
						</Accordion.Item>
					{/each}
				</Accordion.Root>
			{/if}
		</section>
	{/if}

	<!-- Offline broadcast replays -->
	{#if replayDownloads.length > 0}
		<section class="mb-10">
			<div class="mb-4 flex items-center gap-2">
				<Radio class="h-5 w-5 text-primary" />
				<h2 class="text-xl font-semibold">{strings.broadcasts.replayOfflineHeading}</h2>
			</div>
			<div class="grid gap-3">
				{#each replayDownloads as download (download.chapterId)}
					<div class="rounded-xl border bg-card p-3 shadow-sm">
						<a
							href={`/broadcasts/${download.broadcastId ?? ''}`}
							class="inline-block max-w-full truncate text-base font-semibold text-foreground hover:text-primary hover:underline"
						>
							{download.title ?? strings.broadcasts.replayOfflineHeading}
						</a>
						<BroadcastReplayOfflinePanel kind="published" offline={replayOfflineUi(download)} />
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Saved offline volumes -->
	<section>
		<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
			<h2 class="text-xl font-semibold">{strings.downloads.savedVolumesHeading}</h2>
			{#if downloadedGroups.length > 0}
				<Button
					variant="outline"
					size="sm"
					class="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
					onclick={openDeleteAllDialog}
				>
					<Trash2 class="h-4 w-4" />
					{strings.downloads.deleteAllBtn}
				</Button>
			{/if}
		</div>

		{#if downloadedGroups.length === 0}
			<Empty class="border">
				<h3 class="text-lg font-semibold">{strings.downloads.noDownloadsTitle}</h3>
				<p class="mt-2 text-sm text-muted-foreground">{strings.downloads.noDownloadsDesc}</p>
			</Empty>
		{:else}
			<Accordion.Root type="multiple" class="w-full rounded-xl border bg-card shadow-sm">
				{#each paginatedDownloadedGroups as group (group.volumeId + ':' + group.versionId)}
					<Accordion.Item value={`${group.volumeId}:${group.versionId}`}>
						<div class="flex items-center gap-2 px-4 py-3">
							<div class="flex min-w-0 flex-1 items-center gap-4">
								{#if group.volume?.coverUrl}
									<a
										href={`/books/${group.volume.bookId}/${group.volume.id}`}
										aria-label={strings.downloads.goToVolumeAria}
									>
										<BlurhashImage
											src={group.volume.coverUrl}
											blurhash={group.volume.blurhash}
											alt={strings.downloads.coverAlt}
											class="aspect-[7/10] w-10 rounded-md shadow-sm"
										/>
									</a>
								{/if}
								<div class="min-w-0 flex-1 text-left">
									<a
										href={group.volume
											? resolve(`/books/${group.volume.bookId}/${group.volume.id}`)
											: '#'}
										class="block w-fit max-w-full truncate text-base font-semibold text-foreground hover:underline"
										onclick={(e) => e.stopPropagation()}
									>
										{group.volume?.title || strings.downloads.volumeFallback(group.volumeId)}
									</a>
									{#if group.book}
										<a
											href={`/books/${group.book.id}#volumes`}
											onclick={(e) => e.stopPropagation()}
											class="mt-0.5 block w-fit max-w-full truncate text-[11px] text-muted-foreground hover:text-foreground hover:underline"
										>
											{group.book.title}
										</a>
									{/if}
									<p class="mt-0.5 text-xs font-medium text-green-600">
										{strings.downloads.availableOffline(group.items.length)}
										{#if groupTotalBytes(group.items) > 0}
											<span class="font-normal text-muted-foreground">
												· {formatBytes(groupTotalBytes(group.items))}
											</span>
										{/if}
									</p>
									{#if group.versionId !== 'default' || hasMultipleVersions(group.volumeId)}
										<span
											class="mt-1 inline-flex w-fit rounded-md border px-2 py-0.5 text-[11px] font-semibold {group.versionId ===
											'default'
												? 'border-primary/30 bg-primary/10 text-primary'
												: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'}"
										>
											{group.versionId === 'default'
												? strings.books.newVersionLabel
												: strings.books.oldVersionLabel}
										</span>
									{/if}
								</div>
							</div>
							<Accordion.Trigger
								class="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
								title={strings.downloads.showChaptersTitle}
								aria-label={strings.downloads.showChaptersTitle}
							>
								<span class="hidden sm:inline">{strings.downloads.chaptersShort}</span>
							</Accordion.Trigger>
						</div>
						<Accordion.Content class="border-t bg-muted/5 p-3 pt-2">
							<div class="mt-1 flex flex-col gap-2">
								{#each group.items as { chapter, download } (download.chapterId)}
									{@const stats = manager.getProgress(download.chapterId)}
									<Item
										class="flex items-center justify-between rounded-lg border bg-background p-3 transition-colors hover:bg-muted/10"
									>
										{@const hasBroadcastChat =
											broadcastChatChapterIds.has(download.chapterId) ||
											broadcastChatChapterIds.has(download.baseChapterId ?? '')}
										<div class="min-w-0 flex-1 pr-4">
											<a
												href={`/books/${group.book?.id ?? group.volume?.bookId}/${group.volumeId}?chapter=${encodeURIComponent(download.baseChapterId ?? chapter.id)}&version=${encodeURIComponent(download.versionId ?? 'default')}`}
												class="inline-block w-fit max-w-full truncate text-sm font-medium hover:text-primary hover:underline"
												>{download.title || chapter.title}</a
											>{@render replayBadge(
												download,
												hasBroadcastChat ||
													replayChatChapterIds.has(download.baseChapterId ?? download.chapterId)
											)}
											<p class="mt-1 text-xs text-muted-foreground">
												{strings.downloads.sizeLabel(
													stats.totalBytes > 0
														? formatBytes(stats.totalBytes)
														: strings.downloads.sizeUnknown
												)}
											</p>
										</div>
										<Button
											variant="ghost"
											size="icon"
											class="shrink-0 text-muted-foreground hover:text-destructive"
											title={strings.downloads.deleteChapterTitle}
											onclick={() =>
												openDeleteDialog(
													[{ chapterId: download.chapterId, audioUrl: download.audioUrl }],
													strings.downloads.deleteSingleTitle,
													strings.downloads.deleteSingleDesc(download.title || chapter.title)
												)}
										>
											<Trash2 class="h-4.5 w-4.5" />
										</Button>
									</Item>
								{/each}
							</div>
							<div class="mt-3 flex justify-end border-t border-border/50 pt-3">
								<Button
									variant="outline"
									size="sm"
									class="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
									onclick={() =>
										openDeleteDialog(
											group.items.map(({ download }) => ({
												chapterId: download.chapterId,
												audioUrl: download.audioUrl
											})),
											strings.downloads.deleteVolumeTitle,
											strings.downloads.deleteVolumeDesc(
												group.volume?.title ?? formatVolumeLabel(group.volume)
											)
										)}
								>
									<Trash2 class="h-4 w-4" />
									{downloadedVersionsForVolume(group.volumeId) > 1
										? strings.downloads.deleteThisVersionBtn
										: strings.downloads.deleteVolumeBtn}
								</Button>
							</div>
						</Accordion.Content>
					</Accordion.Item>
				{/each}
			</Accordion.Root>

			{#if downloadedGroups.length > 0}
				<PaginationBar
					totalItems={downloadedGroups.length}
					bind:currentPage={downloadedPage}
					bind:pageSize={downloadedPageSize}
				/>
			{/if}
		{/if}
	</section>
</div>
<ConfirmModal
	bind:open={isDeleteModalOpen}
	title={deleteTarget?.title ?? strings.downloads.deleteSingleTitle}
	description={deleteTarget?.description ?? strings.downloads.deleteDefaultDesc}
	confirmLabel={strings.common.delete}
	cancelLabel={strings.common.cancel}
	confirming={isDeleting}
	destructive
	onConfirm={confirmDelete}
	onCancel={closeDeleteDialog}
/>
