<script lang="ts">
	import { pageTitle, strings } from '$lib/shared/constants';
	import { useDownloads } from '../model/downloadManager.svelte';
	import { db, useDexie, type OfflineDownload } from '$lib/features/offline-db';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import {
		cacheBroadcastReplayPageForOffline,
		fetchBroadcastReplaySnapshot
	} from '../model/broadcastReplayService';
	import type { BroadcastReplayOfflineUi } from '../model/replayOfflineUi';
	import type { DownloadsPageData } from '$lib/server/downloads-page';
	import { SvelteMap } from 'svelte/reactivity';
	import { formatVolumeLabel } from '$lib/shared/lib/utils';
	import { nonNetworkErrorMessage } from '$lib/shared/lib/errors';
	import DownloadsHero from './parts/DownloadsHero.svelte';
	import ActiveDownloadsSection from './parts/ActiveDownloadsSection.svelte';
	import ReplayOfflineSection from './parts/ReplayOfflineSection.svelte';
	import SavedDownloadsSection from './parts/SavedDownloadsSection.svelte';
	import {
		groupDownloadChapters,
		type DownloadChapterItem,
		type DownloadGroup,
		type DownloadReplayMarkers
	} from './downloadGroups';

	let { data }: { data: DownloadsPageData } = $props();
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
			replayErrors[broadcastId] = nonNetworkErrorMessage(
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
			replayErrors[broadcastId] = nonNetworkErrorMessage(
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
			replayErrors[broadcastId] = nonNetworkErrorMessage(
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
			replayErrors[broadcastId] = nonNetworkErrorMessage(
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

	const replayMarkers = $derived<DownloadReplayMarkers>({
		replayChapterIds,
		replayChatChapterIds,
		broadcastChatChapterIds
	});

	type DownloadQueueEntry = (typeof manager.downloadedChapters)[number];

	function buildGroups(items: readonly DownloadQueueEntry[]): DownloadGroup[] {
		return groupDownloadChapters(
			items,
			volumesMap,
			booksMap,
			(download) => manager.getProgress(download.chapterId),
			hasMultipleVersions
		);
	}

	const activeGroups = $derived(
		buildGroups([...manager.downloadingChapters, ...manager.queuedChapters])
	);
	const downloadedGroups = $derived(buildGroups(manager.downloadedChapters));

	function downloadedVersionsForVolume(volumeId: string): number {
		return new Set(
			downloadedGroups
				.filter((group) => group.volumeId === volumeId)
				.map((group) => group.versionId)
		).size;
	}

	const totalSavedBytes = $derived(
		downloadedGroups.reduce((sum, group) => sum + group.totalBytes, 0) +
			replayDownloads.reduce(
				(sum, download) =>
					sum + (download.totalBytes || manager.getProgress(download.chapterId).totalBytes || 0),
				0
			)
	);

	const replayItems = $derived(
		replayDownloads.map((download) => ({ download, offline: replayOfflineUi(download) }))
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

	function toDeleteTargetItem(download: OfflineDownload): DeleteTargetItem {
		return { chapterId: download.chapterId, audioUrl: download.audioUrl };
	}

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

	function openDeleteChapterDialog(item: DownloadChapterItem) {
		const { chapter, download } = item;
		openDeleteDialog(
			[toDeleteTargetItem(download)],
			strings.downloads.deleteSingleTitle,
			strings.downloads.deleteSingleDesc(download.title || chapter.title)
		);
	}

	function openDeleteGroupDialog(group: DownloadGroup) {
		openDeleteDialog(
			group.items.map(({ download }) => toDeleteTargetItem(download)),
			strings.downloads.deleteVolumeTitle,
			strings.downloads.deleteVolumeDesc(group.volume?.title ?? formatVolumeLabel(group.volume))
		);
	}

	function groupDeleteLabel(group: DownloadGroup): string {
		return downloadedVersionsForVolume(group.volumeId) > 1
			? strings.downloads.deleteThisVersionBtn
			: strings.downloads.deleteVolumeBtn;
	}

	function openDeleteAllDialog() {
		const items = downloadedGroups.flatMap((group) =>
			group.items.map(({ download }) => toDeleteTargetItem(download))
		);
		if (items.length === 0) return;
		openDeleteDialog(
			items,
			strings.downloads.deleteAllTitle,
			strings.downloads.deleteAllDesc(items.length)
		);
	}
</script>

<svelte:head>
	<title>{pageTitle(strings.downloads.pageTitle)}</title>
	<meta name="description" content={strings.downloads.metaDescription} />
</svelte:head>

<div class="layout-content py-6 md:py-10">
	<DownloadsHero {totalSavedBytes} />

	<ActiveDownloadsSection
		groups={activeGroups}
		replay={replayMarkers}
		onClearQueue={() => manager.cancelAllQueued()}
		onCancelChapter={(item) => manager.cancelDownload(item.download.chapterId)}
		onCancelGroup={(group) => manager.cancelVolumeVersion(group.volumeId, group.versionId)}
	/>

	<ReplayOfflineSection items={replayItems} />

	<SavedDownloadsSection
		groups={paginatedDownloadedGroups}
		totalGroups={downloadedGroups.length}
		bind:page={downloadedPage}
		bind:pageSize={downloadedPageSize}
		replay={replayMarkers}
		{groupDeleteLabel}
		onDeleteChapter={openDeleteChapterDialog}
		onDeleteGroup={openDeleteGroupDialog}
		onDeleteAll={openDeleteAllDialog}
	/>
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
