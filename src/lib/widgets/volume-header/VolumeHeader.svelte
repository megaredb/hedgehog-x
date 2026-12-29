<script lang="ts">
	import { audioStore } from '$lib/features/audio-player';
	import { invalidateVolumeStats, loadVolumeStats } from '$lib/features/services';
	import {
		db,
		type OfflineVolume,
		type OfflineChapter,
		type OfflineBook,
		type OfflineProgress
	} from '$lib/features/offline-db';
	import { useDexie } from '$lib/features/offline-db';
	import ShareModal from '$lib/features/share/ui/ShareModal.svelte';
	import { ImageLightbox } from '$lib/shared/ui/lightbox';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { strings } from '$lib/shared/constants';
	import { extractAverageColor, formatVolumeLabel, resolveMediaUrl } from '$lib/shared/lib/utils';
	import { useDownloads, getProbedAudioSize, probeAudioSizesBatch } from '$lib/features/downloads';
	import {
		VolumeDownloadsModal,
		VolumeHeaderActions,
		VolumeHeaderBackdrop,
		VolumeHeaderCover,
		VolumeHeaderStats,
		VolumeHeaderSummary,
		buildAvailableVersions,
		computeListenedStats,
		totalChapterDuration,
		versionSizeBytes,
		type VolumeChapterVersion
	} from '$lib/features/volume/ui/header-parts';

	interface Props {
		volume: OfflineVolume | undefined;
		chapters: OfflineChapter[];
		book?: OfflineBook;
		bookId?: string;
		isLoading?: boolean;
		positionLabel?: string;
		chapterVersions?: VolumeChapterVersion[];
		serverProgress?: Array<{
			chapterId: string;
			versionId: string;
			progressSeconds: number;
			isCompleted: boolean | null;
		}>;
	}

	let {
		volume,
		chapters,
		book,
		bookId,
		isLoading = false,
		positionLabel = '',
		chapterVersions = [],
		serverProgress = []
	}: Props = $props();

	const manager = useDownloads();
	let totalLikes = $state(0);
	let totalListenedSeconds = $state(0);
	let statsLoaded = $state(false);

	$effect(() => {
		const volumeId = volume?.id;
		if (!volumeId) return;
		let cancelled = false;
		const load = async (force = false) => {
			const data = await loadVolumeStats(volumeId, { force });
			if (!data || cancelled) return;
			totalLikes = Number(data.likes ?? 0);
			totalListenedSeconds = Number(data.listenedSeconds ?? 0);
			statsLoaded = true;
		};
		void load();
		const onLikeChanged = (event: Event) => {
			const detail = (event as CustomEvent<{ liked?: boolean; volumeId?: string }>).detail;
			if (!detail || (detail.volumeId && detail.volumeId !== volumeId)) return;
			if (typeof detail.liked === 'boolean') {
				totalLikes = Math.max(0, totalLikes + (detail.liked ? 1 : -1));
			}
			invalidateVolumeStats(volumeId);
			window.setTimeout(() => void load(true), 900);
		};
		window.addEventListener('hedgehog:chapter-like-changed', onLikeChanged);
		return () => {
			cancelled = true;
			window.removeEventListener('hedgehog:chapter-like-changed', onLikeChanged);
		};
	});

	$effect(() => {
		const volumeId = volume?.id;
		if (!volumeId) return;
		const timer = window.setInterval(() => {
			if (audioStore.isPlaying && audioStore.currentTrack?.volumeId === volumeId) {
				// Wall-clock tick: statistics visibly advance every second while this
				// listener is playing, independent of provider timestamp granularity.
				totalListenedSeconds += 1;
			}
		}, 1000);
		return () => window.clearInterval(timer);
	});

	let isLightboxOpen = $state(false);
	let isShareModalOpen = $state(false);
	let isDownloadModalOpen = $state(false);
	let isDeleteVolumeModalOpen = $state(false);
	let isDeletingVolume = $state(false);
	let accentColor = $state('59 130 246');

	const targetBookId = $derived(book?.id || bookId || volume?.bookId);
	const liveBookQuery = useDexie(
		() => (targetBookId ? db.books.get(targetBookId) : Promise.resolve(undefined)),
		() => undefined,
		() => targetBookId
	);
	const activeBook = $derived(book ?? liveBookQuery.data);

	const isPlayingThisVolume = $derived(
		audioStore.isPlaying && audioStore.currentTrack?.volumeId === volume?.id
	);

	const isFullyDownloaded = $derived(
		chapters.length > 0 && chapters.every((chapter) => manager.isDownloaded(chapter.id))
	);

	const activeVolumeDownloads = $derived(
		manager.downloads.filter(
			(download) =>
				download.volumeId === volume?.id &&
				(download.status === 'downloading' || download.status === 'queued')
		)
	);
	const isVolumeDownloading = $derived(activeVolumeDownloads.length > 0);
	const volumeDownloadPercent = $derived.by(() => {
		if (activeVolumeDownloads.length === 0) return 0;
		let totalBytes = 0;
		let downloadedBytes = 0;
		let percentageSum = 0;
		for (const download of activeVolumeDownloads) {
			const progress = manager.getProgress(download.chapterId);
			totalBytes += Math.max(0, progress.totalBytes);
			downloadedBytes += Math.max(0, progress.downloadedBytes);
			percentageSum += Math.max(0, Math.min(100, progress.percentage));
		}
		if (totalBytes > 0) return Math.round((downloadedBytes / totalBytes) * 100);
		return Math.round(percentageSum / activeVolumeDownloads.length);
	});

	const availableVersions = $derived(buildAvailableVersions(chapterVersions));

	function downloadVersion(versionId: string) {
		if (!volume) return;
		if (versionId === 'default') {
			void manager.enqueueVolume(volume.id, chapters);
		} else {
			void manager.enqueueVolume(
				volume.id,
				chapters,
				versionId,
				chapterVersions.filter((version) => version.versionId === versionId)
			);
		}
		isDownloadModalOpen = false;
	}

	function openDownloadManager() {
		if (!volume) return;
		if (availableVersions.length <= 1) {
			if (isFullyDownloaded) {
				isDeleteVolumeModalOpen = true;
				return;
			}
			downloadVersion('default');
			return;
		}
		isDownloadModalOpen = true;
	}

	async function confirmDeleteVolumeDownloads() {
		if (!volume) return;
		isDeletingVolume = true;
		try {
			await manager.deleteVolume(volume.id);
			isDeleteVolumeModalOpen = false;
			isDownloadModalOpen = false;
		} finally {
			isDeletingVolume = false;
		}
	}

	function downloadAllVersions() {
		if (!volume) return;
		void manager.enqueueVolume(volume.id, chapters);
		for (const version of availableVersions) {
			if (version.id !== 'default') downloadVersion(version.id);
		}
		isDownloadModalOpen = false;
	}

	$effect(() => {
		const coverUrl = volume?.coverUrl;
		if (!coverUrl) return;
		let cancelled = false;
		extractAverageColor(resolveMediaUrl(coverUrl)).then((color) => {
			if (!cancelled) accentColor = color.rgbString;
		});
		return () => {
			cancelled = true;
		};
	});

	const progressQuery = useDexie(
		() => db.progress.toArray(),
		() => [] as OfflineProgress[],
		() => []
	);

	const totalDurationSeconds = $derived(totalChapterDuration(chapters));

	$effect(() => {
		const missingUrls: string[] = [];
		for (const chapter of chapters) {
			if (!chapter.audioSizeBytes && chapter.audioUrl) missingUrls.push(chapter.audioUrl);
		}
		for (const version of chapterVersions) {
			if (!version.audioSizeBytes && version.audioUrl) missingUrls.push(version.audioUrl);
		}
		if (missingUrls.length > 0) {
			void probeAudioSizesBatch(missingUrls);
		}
	});

	const defaultVolumeSizeBytes = $derived(
		versionSizeBytes('default', chapters, chapterVersions, getProbedAudioSize)
	);

	const listenedStats = $derived(
		computeListenedStats(chapters, serverProgress, progressQuery.data)
	);
</script>

<svelte:head>
	{#if volume?.coverUrl}
		<link rel="preload" as="image" href={resolveMediaUrl(volume.coverUrl)} fetchpriority="high" />
	{/if}
</svelte:head>

<div
	class="relative mb-8 overflow-hidden rounded-3xl border bg-card p-6 shadow-sm transition-all duration-500 {isPlayingThisVolume
		? 'border-primary/40 shadow-md ring-1 ring-primary/20'
		: 'border-border/60'}"
	style="--vol-accent: {accentColor};"
>
	<VolumeHeaderBackdrop isPlaying={isPlayingThisVolume} />

	<div
		class="relative z-10 flex flex-col items-center gap-6 text-center sm:flex-row sm:items-stretch sm:gap-7 sm:text-left"
	>
		<VolumeHeaderCover
			{volume}
			{isLoading}
			isPlaying={isPlayingThisVolume}
			onZoom={() => (isLightboxOpen = true)}
		/>

		<div class="flex flex-1 flex-col justify-between">
			<div>
				<VolumeHeaderSummary {volume} {positionLabel} />

				{#if !isLoading && chapters.length > 0}
					<VolumeHeaderStats
						chaptersCount={chapters.length}
						{totalDurationSeconds}
						listenedPercent={listenedStats.percent}
						{statsLoaded}
						{totalLikes}
						{totalListenedSeconds}
						sizeBytes={defaultVolumeSizeBytes}
					/>
				{/if}
			</div>

			<VolumeHeaderActions
				showDownload={Boolean(volume && chapters.length > 0)}
				{isFullyDownloaded}
				downloading={isVolumeDownloading}
				downloadPercent={volumeDownloadPercent}
				onCancelDownload={() => {
					if (volume) void manager.cancelVolumeQueue(volume.id);
				}}
				versionCount={availableVersions.length}
				{defaultVolumeSizeBytes}
				onDownload={openDownloadManager}
				onShare={() => (isShareModalOpen = true)}
			/>
		</div>
	</div>
</div>

<!-- Volume download manager -->
<VolumeDownloadsModal
	bind:open={isDownloadModalOpen}
	{volume}
	{chapters}
	{chapterVersions}
	versions={availableVersions}
	downloads={manager.downloads}
	onDownloadVersion={downloadVersion}
	onDeleteVersion={(versionId) => void manager.deleteVolumeVersion(volume?.id ?? '', versionId)}
	onDownloadAll={downloadAllVersions}
	onRequestDeleteAll={() => (isDeleteVolumeModalOpen = true)}
/>

<ConfirmModal
	bind:open={isDeleteVolumeModalOpen}
	title={strings.volume.deleteDownloadedVolumeTitle}
	description={volume
		? strings.volume.deleteDownloadedVolumeDesc(volume.title)
		: strings.volume.deleteDownloadedVolumeFallbackDesc}
	confirmLabel={strings.common.delete}
	cancelLabel={strings.common.cancel}
	destructive={true}
	confirming={isDeletingVolume}
	onConfirm={confirmDeleteVolumeDownloads}
	onCancel={() => (isDeleteVolumeModalOpen = false)}
/>

<!-- Lightbox modal for enlarged volume cover -->
{#if volume?.coverUrl}
	<ImageLightbox
		bind:open={isLightboxOpen}
		src={volume.coverUrl}
		alt={volume.title}
		caption="{volume.title} • {formatVolumeLabel(volume)}"
	/>
{/if}

<!-- Share modal for volume / chapter timestamp -->
<ShareModal
	bind:open={isShareModalOpen}
	book={activeBook}
	{volume}
	{chapters}
	currentChapterId={audioStore.currentTrack?.volumeId === volume?.id
		? String(audioStore.currentTrack?.id)
		: undefined}
	currentTime={audioStore.currentTrack?.volumeId === volume?.id ? audioStore.currentTime : 0}
/>
