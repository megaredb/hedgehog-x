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
	import TelegramComments from '$lib/features/comments/ui/TelegramComments.svelte';
	import AdSlot from '$lib/features/ads/ui/AdSlot.svelte';
	import VolumeCompletionModal from '$lib/features/volume/ui/VolumeCompletionModal.svelte';
	import { OpenGraphMeta, formatVolumeOgTitle } from '$lib/shared/ui/seo';
	import {
		Bookmark as BookmarkIcon,
		Headphones,
		Image as ImageIcon,
		MessageSquare
	} from '@lucide/svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { strings } from '$lib/shared/constants';
	import { extractTelegramDiscussion } from '$lib/shared/lib/utils';

	let { data }: { data: PageData } = $props();

	type VolumeTab = 'chapters' | 'bookmarks' | 'illustrations' | 'comments';
	const queryTab = page.url.searchParams.get('tab');
	let activeTab = $state<VolumeTab>(
		queryTab === 'bookmarks' || queryTab === 'illustrations' || queryTab === 'comments'
			? queryTab
			: 'chapters'
	);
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
	const chapters = $derived.by(() => {
		if (chaptersQuery.data.length === 0) return serverData.chapters ?? [];
		const authoritative = new Map(
			(serverData.chapters ?? []).map((chapter) => [chapter.id, chapter.durationSeconds])
		);
		return chaptersQuery.data.map((chapter) => {
			const durationSeconds = authoritative.get(chapter.id);
			return durationSeconds != null && durationSeconds > 0
				? { ...chapter, durationSeconds }
				: chapter;
		});
	});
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
		(allBookVolumesQuery.data.length > 0
			? allBookVolumesQuery.data
			: (serverData.volumes ?? [])
		).filter((volume) => isAdminViewer || volume.published !== false)
	);
	const volumeBookmarks = $derived(volumeBookmarksQuery.data);
	const audioVersions = $derived(data.audioVersions ?? []);
	const chapterVersions = $derived(data.chapterVersions ?? []);
	const chapterVersionLikes = $derived(data.chapterVersionLikes ?? []);
	const hasAlternativeVersions = $derived(
		chapterVersions.some((version) => version.versionId !== 'default')
	);
	const versionOptions = $derived([
		{
			id: 'default',
			label: strings.books.newVersionLabel,
			description: strings.books.newVersionDescription
		},
		...(hasAlternativeVersions
			? audioVersions
					.filter((version) => version.id !== 'default')
					.map((version) => ({
						id: version.id,
						label: version.id === 'old' ? strings.books.oldVersionLabel : version.label,
						description: version.description ?? ''
					}))
			: [])
	]);

	function handleVersionChange(versionId: string) {
		if (versionId === selectedVersionId) return;
		selectedVersionId = versionId;
	}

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
		const current = new URL(window.location.href);
		const next = new URL(current);
		if (activeTab === 'chapters') next.searchParams.delete('tab');
		else next.searchParams.set('tab', activeTab);
		if (selectedVersionId === 'default') next.searchParams.delete('version');
		else next.searchParams.set('version', selectedVersionId);
		const target = next.pathname + next.search + next.hash;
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
		const key = `${chapterId}:${versionId ?? selectedVersionId}`;
		if (handledChapterAnchor === key) return;
		handledChapterAnchor = key;
		activeTab = 'chapters';
		setTimeout(() => {
			document.getElementById(`chapter-${chapterId}`)?.scrollIntoView({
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
		const targetVersionId =
			requestedVersion && versionOptions.some((version) => version.id === requestedVersion)
				? requestedVersion
				: selectedVersionId;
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
	const nextVolume = $derived.by(() => {
		if (!volume) return null;
		const currentIndex = allBookVolumes.findIndex((v) => v.id === volume.id);
		return currentIndex >= 0 ? (allBookVolumes[currentIndex + 1] ?? null) : null;
	});

	// Latest chapter of the volume that has a valid Telegram discussion post linked
	const latestChapterWithTelegram = $derived.by(() => {
		return (
			chapters
				.slice()
				.reverse()
				.find((c) => Boolean(extractTelegramDiscussion(c.telegramPostUrl))) || null
		);
	});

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

	const audioOgUrl = $derived.by(() => {
		if (audioStore.currentTrack?.volumeId === volume?.id && audioStore.currentTrack?.url) {
			return audioStore.currentTrack.url;
		}
		return chapters[0]?.audioUrl || null;
	});
	let discussionScrollEl = $state<HTMLDivElement | null>(null);
	let stickDiscussionToBottom = true;
	let isDiscussionAutoScrolling = false;

	$effect(() => {
		if (activeTab === 'comments') {
			stickDiscussionToBottom = true;
			requestAnimationFrame(scrollDiscussionToBottom);
		}
	});

	function scrollDiscussionToBottom() {
		if (!discussionScrollEl || !stickDiscussionToBottom) return;
		isDiscussionAutoScrolling = true;
		discussionScrollEl.scrollTop = discussionScrollEl.scrollHeight;
		requestAnimationFrame(() => {
			isDiscussionAutoScrolling = false;
		});
	}

	function handleDiscussionScroll() {
		if (!discussionScrollEl || isDiscussionAutoScrolling) return;
		const distanceFromBottom =
			discussionScrollEl.scrollHeight -
			discussionScrollEl.scrollTop -
			discussionScrollEl.clientHeight;
		stickDiscussionToBottom = distanceFromBottom <= 60;
	}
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
		<div class="mb-5 flex flex-col gap-2.5 lg:flex-row lg:items-center">
			<Tabs.List
				class="order-1 grid w-full grid-cols-2 gap-1 rounded-xl bg-muted/60 p-1 group-data-horizontal/tabs:h-auto sm:grid-cols-4 sm:group-data-horizontal/tabs:h-10 lg:order-1 lg:flex-1"
			>
				<Tabs.Trigger
					value="chapters"
					class="min-h-11 w-full min-w-0 justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] leading-tight sm:min-h-0 sm:px-2 sm:py-1 sm:text-sm"
				>
					<Headphones class="h-4 w-4 shrink-0" />
					<span class="truncate">{strings.volume.chaptersTab} ({chapters.length})</span>
				</Tabs.Trigger>
				<Tabs.Trigger
					value="bookmarks"
					class="min-h-11 w-full min-w-0 justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] leading-tight sm:min-h-0 sm:px-2 sm:py-1 sm:text-sm"
				>
					<BookmarkIcon class="h-4 w-4 shrink-0" />
					<span class="truncate">{strings.volume.bookmarksTab} ({volumeBookmarks.length})</span>
				</Tabs.Trigger>
				<Tabs.Trigger
					value="illustrations"
					class="min-h-11 w-full min-w-0 justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] leading-tight sm:min-h-0 sm:px-2 sm:py-1 sm:text-sm"
				>
					<ImageIcon class="h-4 w-4 shrink-0" />
					<span class="truncate">{strings.volume.illustrationsTab}</span>
				</Tabs.Trigger>
				<Tabs.Trigger
					value="comments"
					class="min-h-11 w-full min-w-0 justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] leading-tight sm:min-h-0 sm:px-2 sm:py-1 sm:text-sm"
				>
					<MessageSquare class="h-4 w-4 shrink-0" />
					<span class="truncate">{strings.volume.commentsTab}</span>
				</Tabs.Trigger>
			</Tabs.List>

			{#if versionOptions.length > 1}
				<div
					class="order-2 flex w-full items-center gap-1 rounded-xl border border-border/60 bg-card/60 p-1 lg:order-2 lg:w-auto lg:shrink-0"
					role="radiogroup"
					aria-label={strings.books.voiceVersionAria}
				>
					{#each versionOptions as version (version.id)}
						<button
							type="button"
							role="radio"
							aria-checked={selectedVersionId === version.id}
							class="min-h-10 flex-1 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden sm:min-h-8 lg:flex-none {selectedVersionId ===
							version.id
								? 'bg-primary text-primary-foreground'
								: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
							onclick={() => handleVersionChange(version.id)}
							title={version.description}
						>
							{version.label}
						</button>
					{/each}
				</div>
			{/if}
		</div>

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
			<div
				class="-mx-4 rounded-none border-y border-border/60 bg-card py-4 shadow-sm sm:mx-0 sm:rounded-2xl sm:border sm:p-6"
			>
				<div class="mb-3 flex items-center justify-between px-4 sm:mb-4 sm:px-0">
					<div>
						<h2 class="text-lg font-bold text-foreground">{strings.volume.discussionTitle}</h2>
						{#if latestChapterWithTelegram}
							<p class="text-xs text-muted-foreground">
								{strings.volume.discussionSubtitle(
									latestChapterWithTelegram.chapterNumber,
									latestChapterWithTelegram.title
								)}
							</p>
						{/if}
					</div>
				</div>
				{#if activeTab === 'comments'}
					<div
						bind:this={discussionScrollEl}
						onscroll={handleDiscussionScroll}
						class="max-h-[75dvh] overflow-y-auto overscroll-contain"
					>
						<TelegramComments
							discussion={latestChapterWithTelegram?.telegramPostUrl}
							edgeToEdge={true}
							onContentResize={scrollDiscussionToBottom}
						/>
					</div>
				{/if}
			</div>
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
