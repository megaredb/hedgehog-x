<script lang="ts">
	import type { BookVolumePageData } from '$lib/server/book-volume-page';
	import type { LayoutPageData } from '$lib/server/layout-page';

	type PageData = BookVolumePageData & LayoutPageData;
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { afterNavigate, goto, replaceState as replaceShallowState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { audioStore } from '$lib/features/audio-player';
	import {
		db,
		type OfflineBook,
		type OfflineBookmark,
		type OfflineChapter,
		type OfflineVolume
	} from '$lib/features/offline-db';
	import { useDexie } from '$lib/features/offline-db';
	import { parseShareParams } from '$lib/shared/lib/share.js';
	import { playChapter } from '$lib/features/services';
	import * as Tabs from '$lib/shared/ui/tabs';
	import VolumeHeader from '$lib/features/volume/ui/VolumeHeader.svelte';
	import VolumeChaptersTab from '$lib/features/volume/ui/VolumeChaptersTab.svelte';
	import VolumeIllustrationsTab from '$lib/features/volume/ui/VolumeIllustrationsTab.svelte';
	import VolumeBookmarksTab from '$lib/features/volume/ui/VolumeBookmarksTab.svelte';
	import AdSlot from '$lib/features/ads/ui/AdSlot.svelte';
	import VolumeCompletionModal from '$lib/features/volume/ui/VolumeCompletionModal.svelte';
	import { OpenGraphMeta, formatVolumeOgTitle } from '$lib/shared/ui/seo';
	import { SvelteSet } from 'svelte/reactivity';
	import { strings } from '$lib/shared/constants';
	import {
		VolumePageNav,
		VolumeDiscussionPanel,
		resolveVolumeTab,
		buildVolumeVersionOptions,
		resolveVolumeChapters,
		filterVisibleVolumes,
		findNextVolume,
		findLatestTelegramChapter,
		pickVolumeVersion,
		volumePageUrl,
		resolveVolumeOgAudioUrl,
		type VolumeTab
	} from './page-parts';

	let { data }: { data: PageData } = $props();

	const queryTab = page.url.searchParams.get('tab');
	let activeTab = $state<VolumeTab>(resolveVolumeTab(queryTab));
	let selectedVersionId = $state(page.url.searchParams.get('version') ?? 'default');
	let isCompletionModalOpen = $state(false);

	const volumeQuery = useDexie(
		() => db.volumes.get(data.volumeId),
		() => undefined,
		() => [data.volumeId]
	);

	const chaptersQuery = useDexie(
		() => db.chapters.where('volumeId').equals(data.volumeId).sortBy('chapterNumber'),
		() => [],
		() => [data.volumeId]
	);

	const allBookVolumesQuery = useDexie(
		() => db.volumes.where('bookId').equals(data.bookId).sortBy('sortOrder'),
		() => [] as OfflineVolume[],
		() => [data.bookId]
	);

	const bookQuery = useDexie(
		() => db.books.get(data.bookId),
		() => undefined,
		() => [data.bookId]
	);

	const serverData = $derived(
		data as typeof data & {
			book?: OfflineBook;
			volumes?: OfflineVolume[];
			volume?: OfflineVolume;
			chapters?: OfflineChapter[];
		}
	);
	const volume = $derived(volumeQuery.data ?? serverData.volume);
	const chapters = $derived(resolveVolumeChapters(chaptersQuery.data, serverData.chapters));
	const volumeBookmarksQuery = useDexie(
		() => {
			const chapterIds = chapters.map((chapter) => chapter.id);
			if (chapterIds.length === 0) return Promise.resolve([] as OfflineBookmark[]);
			return db.bookmarks.where('chapterId').anyOf(chapterIds).toArray();
		},
		() => [] as OfflineBookmark[],
		() => chapters.map((chapter) => chapter.id).join('|')
	);
	const book = $derived(bookQuery.data ?? serverData.book);
	const isAdminViewer = $derived(Boolean((data as { isAdmin?: boolean }).isAdmin));
	const allBookVolumes = $derived(
		filterVisibleVolumes(
			allBookVolumesQuery.data.length > 0 ? allBookVolumesQuery.data : (serverData.volumes ?? []),
			isAdminViewer
		)
	);
	const volumeBookmarks = $derived(volumeBookmarksQuery.data);
	const audioVersions = $derived(data.audioVersions ?? []);
	const chapterVersions = $derived(data.chapterVersions ?? []);
	const chapterVersionLikes = $derived(data.chapterVersionLikes ?? []);
	const versionOptions = $derived(buildVolumeVersionOptions(audioVersions, chapterVersions));

	$effect(() => {
		if (!versionOptions.some((version) => version.id === selectedVersionId)) {
			selectedVersionId = 'default';
		}
	});

	let lastWrittenUrl = $state(page.url.pathname + page.url.search + page.url.hash);
	let urlSyncReady = $state(false);

	// Wait until SvelteKit has completed the initial navigation before calling
	// replaceState. Calling it from the first effect on a fresh deep link such as
	// ?chapter=...&version=default crashes in the client router (G.$set).
	afterNavigate(() => {
		urlSyncReady = true;
	});

	$effect(() => {
		if (!urlSyncReady) return;
		const target = volumePageUrl(window.location.href, activeTab, selectedVersionId);
		if (target === lastWrittenUrl) return;
		lastWrittenUrl = target;
		// Tab/version changes are client state. Update the query shallowly instead
		// of running a full SvelteKit navigation and reloading the page data.
		replaceShallowState(target, page.state);
	});

	// Handle deep links from bookmarks/history/downloads: ?chapter=...&version=...
	let handledChapterAnchor = '';
	$effect(() => {
		if (chaptersQuery.isLoading || chapters.length === 0) return;
		const chapterId =
			page.url.searchParams.get('chapter') || page.url.hash.replace(/^#chapter-/, '');
		const versionId = page.url.searchParams.get('version');
		if (!chapterId) return;
		if (versionId && versionOptions.some((version) => version.id === versionId)) {
			selectedVersionId = versionId;
		}
		const key = chapterId + ':' + (versionId ?? selectedVersionId);
		if (handledChapterAnchor === key) return;
		handledChapterAnchor = key;
		activeTab = 'chapters';
		setTimeout(() => {
			document.getElementById('chapter-' + chapterId)?.scrollIntoView({
				behavior: 'smooth',
				block: 'center'
			});
		}, 100);
	});

	// Handle `?ch={chapterId}&t={seconds}` URL query parameters on initial load
	let handledUrlParamsForVolumeId: string | null = null;

	$effect(() => {
		if (chaptersQuery.isLoading || chapters.length === 0 || !volume) return;
		if (handledUrlParamsForVolumeId === data.volumeId) return;

		const { chapterId, timestamp } = parseShareParams(page.url.searchParams);
		if (!chapterId) return;

		const targetIndex = chapters.findIndex((c) => c.id === chapterId);
		if (targetIndex === -1) return;

		handledUrlParamsForVolumeId = data.volumeId;
		const targetChapter = chapters[targetIndex];
		const seekTime = timestamp && timestamp > 0 ? timestamp : 0;
		const requestedVersion = page.url.searchParams.get('version');
		const targetVersionId = pickVolumeVersion(requestedVersion, versionOptions, selectedVersionId);
		activeTab = 'chapters';

		void playChapter({
			chapterId: targetChapter.id,
			versionId: targetVersionId,
			position: seekTime,
			chapter: targetChapter,
			chapters,
			volume,
			book
		});
	});

	// Next volume in this book series
	const nextVolume = $derived(findNextVolume(allBookVolumes, volume?.id));

	// Latest chapter of the volume that has a valid Telegram discussion post linked
	const latestChapterWithTelegram = $derived(findLatestTelegramChapter(chapters));

	// Track dismissed volume completions to prevent unwanted popup reappearance
	const dismissedVolumeIds = new SvelteSet<string>();
	let lastTriggeredCompletedAt = 0;

	// Open completion modal ONLY when the last chapter of this volume actively finishes playing
	$effect(() => {
		const completedAt = audioStore.lastCompletedTrackAt;
		if (!completedAt || completedAt <= lastTriggeredCompletedAt) return;
		lastTriggeredCompletedAt = completedAt;

		if (chapters.length === 0) return;
		const lastChapter = chapters[chapters.length - 1];

		if (
			audioStore.lastCompletedTrackId === lastChapter.id &&
			!dismissedVolumeIds.has(data.volumeId)
		) {
			isCompletionModalOpen = true;
		}
	});

	async function handlePlayNextVolume() {
		if (!nextVolume) return;
		dismissedVolumeIds.add(data.volumeId);
		isCompletionModalOpen = false;
		await goto(resolve(`/books/${data.bookId}/${nextVolume.id}`));
	}

	const ogTitle = $derived(formatVolumeOgTitle(volume?.title, book?.title, strings.common.appName));

	const audioOgUrl = $derived(
		resolveVolumeOgAudioUrl(audioStore.currentTrack, volume?.id, chapters)
	);
</script>

<OpenGraphMeta
	title={ogTitle}
	description={volume?.description || strings.books.volumeFallbackDescription}
	image={volume?.coverUrl}
	type="music.album"
	audio={audioOgUrl}
/>

<div class="layout-content mx-auto max-w-5xl py-4 md:py-8">
	<!-- Volume header -->
	<VolumeHeader
		{volume}
		{chapters}
		{book}
		bookId={data.bookId}
		isLoading={volumeQuery.isLoading}
		{chapterVersions}
		serverProgress={data.serverProgress}
	/>

	<!-- Volume tab navigation: Chapters / Illustrations / Discussion -->
	<Tabs.Root bind:value={activeTab} class="w-full">
		<VolumePageNav
			chaptersCount={chapters.length}
			bookmarksCount={volumeBookmarks.length}
			{versionOptions}
			bind:selectedVersionId
		/>

		<!-- Tab 1: Chapters -->
		<Tabs.Content value="chapters" class="outline-none">
			<VolumeChaptersTab
				{volume}
				{chapters}
				bookId={data.bookId}
				isLoading={chaptersQuery.isLoading}
				{selectedVersionId}
				{chapterVersions}
				{chapterVersionLikes}
				serverProgress={data.serverProgress}
			/>
		</Tabs.Content>

		<!-- Tab 2: Bookmarks -->
		<Tabs.Content value="bookmarks" class="outline-none">
			<VolumeBookmarksTab
				bookmarks={volumeBookmarks}
				{chapters}
				{volume}
				{book}
				{chapterVersions}
			/>
		</Tabs.Content>

		<!-- Tab 3: Illustrations -->
		<Tabs.Content value="illustrations" class="outline-none">
			<VolumeIllustrationsTab
				volumeId={data.volumeId}
				{chapters}
				illustrations={data.illustrations}
				{selectedVersionId}
				canSubmitTimecodes={Boolean(data.canSubmitTimecodes)}
				timings={data.chapterIllustrationTimings}
				serverProgress={data.serverProgress}
			/>
		</Tabs.Content>

		<!-- Tab 4: Volume Discussion -->
		<Tabs.Content value="comments" class="outline-none">
			<VolumeDiscussionPanel
				active={activeTab === 'comments'}
				chapter={latestChapterWithTelegram}
			/>
		</Tabs.Content>
	</Tabs.Root>
	<div class="mt-8">
		<AdSlot placement="volume_below_chapters" />
	</div>
</div>

<!-- Volume completion modal -->
<VolumeCompletionModal
	bind:open={isCompletionModalOpen}
	currentVolume={volume}
	{nextVolume}
	support={data.support}
	completionAudio={data.completionAudio}
	onPlayNextVolume={handlePlayNextVolume}
/>
