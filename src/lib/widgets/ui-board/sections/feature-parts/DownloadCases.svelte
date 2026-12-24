<script lang="ts">
	import {
		ActiveDownloadsSection,
		DownloadsHero,
		ReplayOfflineSection,
		SavedDownloadsSection,
		type BroadcastReplayOfflineUi,
		type DownloadChapterItem,
		type DownloadGroup,
		type DownloadReplayMarkers
	} from '$lib/features/downloads';
	import type {
		OfflineBook,
		OfflineChapter,
		OfflineDownload,
		OfflineVolume
	} from '$lib/features/offline-db';
	import { strings } from '$lib/shared/constants';

	type DownloadCasePart = 'hero' | 'hero-used' | 'active' | 'replay' | 'saved' | 'saved-empty';
	let { part }: { part: DownloadCasePart } = $props();

	const MB = 1024 * 1024;
	const BOOK: OfflineBook = {
		id: 'downloads-demo-book',
		title: 'Тени над Невой',
		coverUrl: '',
		status: 'published'
	};

	const EMPTY_MARKERS: DownloadReplayMarkers = {
		replayChapterIds: new Set(),
		replayChatChapterIds: new Set(),
		broadcastChatChapterIds: new Set()
	};

	const SAVED_VOLUME_TITLES = [
		'Том 1. Тени над Невой',
		'Том 2. Холодный рассвет',
		'Том 3. Последний маяк',
		'Том 4. Сказки старого города',
		'Том 5. Ночные огни',
		'Том 6. Механика сна',
		'Том 7. Сны наяву'
	];
	const SAVED_CHAPTER_TITLES = [
		'Глава 1. Первый снег',
		'Глава 2. Старый мост',
		'Глава 3. Последний маяк',
		'Глава 4. Сказки старого города',
		'Глава 5. Ночные огни',
		'Глава 6. Механика сна',
		'Глава 7. Сны наяву'
	];

	function makeSavedGroup(index: number): DownloadGroup {
		const n = index + 1;
		const volumeId = `downloads-demo-volume-${n}`;
		const chapterId = `downloads-demo-ch-${n}`;
		const title = SAVED_CHAPTER_TITLES[index] ?? `Глава ${n}`;
		const totalBytes = (36 + n * 4) * MB;
		const chapter: OfflineChapter = {
			id: chapterId,
			volumeId,
			chapterNumber: n,
			title,
			audioUrl: `/demo/audio/${chapterId}.mp3`,
			durationSeconds: 1200 + n * 30,
			audioSizeBytes: totalBytes,
			likesCount: n
		};
		const download: OfflineDownload = {
			chapterId,
			versionId: 'default',
			title,
			audioUrl: chapter.audioUrl,
			durationSeconds: chapter.durationSeconds,
			volumeId,
			status: 'downloaded',
			progress: 100,
			totalBytes
		};
		const volume: OfflineVolume = {
			id: volumeId,
			bookId: BOOK.id,
			volumeNumber: n,
			title: SAVED_VOLUME_TITLES[index] ?? `Том ${n}`,
			coverUrl: '',
			likesCount: n
		};
		const item: DownloadChapterItem = {
			chapter,
			download,
			stats: { percentage: 100, downloadedBytes: totalBytes, totalBytes }
		};
		return {
			volumeId,
			versionId: 'default',
			volume,
			book: BOOK,
			items: [item],
			totalBytes,
			hasMultipleVersions: index === 0
		};
	}

	const savedGroups = SAVED_VOLUME_TITLES.map((_, index) => makeSavedGroup(index));
	let downloadPage = $state(1);
	let downloadPageSize = $state(5);
	const paginatedSavedGroups = $derived(
		savedGroups.slice((downloadPage - 1) * downloadPageSize, downloadPage * downloadPageSize)
	);

	const SAVED_MARKERS: DownloadReplayMarkers = {
		replayChapterIds: new Set(['downloads-demo-ch-1']),
		replayChatChapterIds: new Set(['downloads-demo-ch-1']),
		broadcastChatChapterIds: new Set()
	};

	function savedGroupDeleteLabel(group: DownloadGroup): string {
		return group.volumeId === 'downloads-demo-volume-1'
			? strings.downloads.deleteThisVersionBtn
			: strings.downloads.deleteVolumeBtn;
	}

	const activeChapter1: OfflineChapter = {
		id: 'downloads-demo-active-ch-1',
		volumeId: 'downloads-demo-active-volume',
		chapterNumber: 1,
		title: 'Глава 1. Пыль на стекле',
		audioUrl: '/demo/audio/downloads-demo-active-ch-1.mp3',
		durationSeconds: 1200,
		audioSizeBytes: 196 * MB,
		likesCount: 3
	};
	const activeChapter2: OfflineChapter = {
		...activeChapter1,
		id: 'downloads-demo-active-ch-2',
		chapterNumber: 2,
		title: 'Глава 2. Шум дождя',
		audioUrl: '/demo/audio/downloads-demo-active-ch-2.mp3',
		audioSizeBytes: 118 * MB
	};
	const activeDownloading: OfflineDownload = {
		chapterId: activeChapter1.id,
		title: activeChapter1.title,
		audioUrl: activeChapter1.audioUrl,
		durationSeconds: activeChapter1.durationSeconds,
		volumeId: activeChapter1.volumeId,
		status: 'downloading',
		progress: 42,
		totalBytes: 196 * MB
	};
	const activeQueued: OfflineDownload = {
		...activeDownloading,
		chapterId: activeChapter2.id,
		title: activeChapter2.title,
		audioUrl: activeChapter2.audioUrl,
		status: 'queued',
		progress: 0,
		totalBytes: 118 * MB
	};
	const activeGroups: DownloadGroup[] = [
		{
			volumeId: 'downloads-demo-active-volume',
			versionId: 'default',
			volume: {
				id: 'downloads-demo-active-volume',
				bookId: BOOK.id,
				volumeNumber: 1,
				title: 'Том 1. Пыль на стекле',
				coverUrl: '',
				likesCount: 2
			},
			book: BOOK,
			totalBytes: 314 * MB,
			hasMultipleVersions: false,
			items: [
				{
					chapter: activeChapter1,
					download: activeDownloading,
					stats: { percentage: 42, downloadedBytes: 82 * MB, totalBytes: 196 * MB }
				},
				{
					chapter: activeChapter2,
					download: activeQueued,
					stats: { percentage: 0, downloadedBytes: 0, totalBytes: 118 * MB }
				}
			]
		}
	];

	const replayDownload: OfflineDownload = {
		chapterId: 'broadcast-replay:downloads-demo',
		kind: 'broadcast-replay',
		broadcastId: 'downloads-demo',
		title: 'Ночной эфир: читаем «Тени над Невой»',
		status: 'queued',
		progress: 0,
		totalFiles: 2,
		completedFiles: 0,
		audioFiles: [
			{
				key: 'downloads-demo-replay-part-1',
				chapterId: 'downloads-demo-replay-part-1',
				versionId: 'default',
				title: 'Эфир, часть 1',
				audioUrl: '/demo/audio/downloads-demo-replay-part-1.mp3',
				durationSeconds: 600
			},
			{
				key: 'downloads-demo-replay-part-2',
				chapterId: 'downloads-demo-replay-part-2',
				versionId: 'default',
				title: 'Эфир, часть 2',
				audioUrl: '/demo/audio/downloads-demo-replay-part-2.mp3',
				durationSeconds: 600
			}
		]
	};
	const replayOffline: BroadcastReplayOfflineUi = {
		snapshot: null,
		download: replayDownload,
		progress: { percentage: 0, downloadedBytes: 0, totalBytes: 0 },
		error: '',
		busy: false,
		onDownload: () => {},
		onUpdate: () => {},
		onResume: () => {},
		onCancel: () => {},
		onDelete: () => {}
	};
	const replayItems = [{ download: replayDownload, offline: replayOffline }];
</script>

{#if part === 'hero' || part === 'hero-used'}
	<div class="w-[620px] max-w-full">
		<DownloadsHero totalSavedBytes={part === 'hero-used' ? 530 * MB : 0} />
	</div>
{:else if part === 'active'}
	<div class="w-[720px] max-w-full">
		<ActiveDownloadsSection
			groups={activeGroups}
			replay={EMPTY_MARKERS}
			onClearQueue={() => {}}
			onCancelChapter={() => {}}
			onCancelGroup={() => {}}
		/>
	</div>
{:else if part === 'replay'}
	<div class="w-[720px] max-w-full">
		<ReplayOfflineSection items={replayItems} />
	</div>
{:else}
	<div class="w-[720px] max-w-full">
		<SavedDownloadsSection
			groups={part === 'saved-empty' ? [] : paginatedSavedGroups}
			totalGroups={part === 'saved-empty' ? 0 : savedGroups.length}
			bind:page={downloadPage}
			bind:pageSize={downloadPageSize}
			replay={SAVED_MARKERS}
			groupDeleteLabel={savedGroupDeleteLabel}
			onDeleteChapter={() => {}}
			onDeleteGroup={() => {}}
			onDeleteAll={() => {}}
		/>
	</div>
{/if}
