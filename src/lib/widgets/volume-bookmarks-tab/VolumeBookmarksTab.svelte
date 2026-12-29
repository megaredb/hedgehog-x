<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { Bookmark } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import {
		Empty,
		EmptyDescription,
		EmptyHeader,
		EmptyMedia,
		EmptyTitle
	} from '$lib/shared/ui/empty';
	import type {
		OfflineBook,
		OfflineBookmark,
		OfflineChapter,
		OfflineVolume
	} from '$lib/features/offline-db';
	import { SharedClipsController, type BookmarkClipTarget } from '$lib/features/services';
	import { BookmarkModals } from '$lib/features/bookmarks/model/bookmark-modals.svelte';
	import { playChapter } from '$lib/features/services';
	import {
		BookmarksList,
		BookmarksTabModals,
		BookmarksToolbar,
		bookmarkAudioVersion,
		bookmarkChapter,
		bookmarkClipTarget,
		bookmarkEditTarget,
		bookmarkPlaybackTarget,
		filterBookmarks,
		hasNonDefaultVersion,
		sortBookmarks,
		type BookmarkChapterAudioVersion,
		type BookmarkClipState,
		type BookmarkSort
	} from '$lib/features/volume/ui/tab-parts';

	interface Props {
		bookmarks: OfflineBookmark[];
		chapters: OfflineChapter[];
		volume: OfflineVolume | undefined;
		book?: OfflineBook;
		chapterVersions?: BookmarkChapterAudioVersion[];
	}

	let { bookmarks, chapters, volume, book, chapterVersions = [] }: Props = $props();

	const clipsCtrl = new SharedClipsController();
	const canShareClip = $derived(Boolean(page.data.subscriptionActive || page.data.isAdmin));
	const modals = new BookmarkModals<OfflineBookmark>(clipsCtrl, toClipTarget);

	function toClipTarget(bookmark: OfflineBookmark): BookmarkClipTarget | null {
		return bookmarkClipTarget(
			bookmark,
			bookmarkChapter(bookmark, chapters),
			bookmarkAudioVersion(bookmark, chapterVersions)
		);
	}

	function sharedClipFor(bookmark: OfflineBookmark) {
		return clipsCtrl.getForTarget(toClipTarget(bookmark));
	}

	function clipStateFor(bookmark: OfflineBookmark): BookmarkClipState {
		return {
			shared: sharedClipFor(bookmark),
			copied: clipsCtrl.copiedBookmarkId === bookmark.id,
			sharing: clipsCtrl.sharingBookmarkId === bookmark.id
		};
	}

	function setClipVisibility(bookmark: OfflineBookmark, isPublic: boolean) {
		const target = toClipTarget(bookmark);
		if (target) void clipsCtrl.setVisibility(target, isPublic);
	}

	function toggleClipVisibility(bookmark: OfflineBookmark) {
		const shared = sharedClipFor(bookmark);
		if (shared) setClipVisibility(bookmark, !shared.isPublic);
	}

	function handleShareBookmark(bookmark: OfflineBookmark) {
		const target = toClipTarget(bookmark);
		if (target) void clipsCtrl.share(target, canShareClip);
	}

	onMount(() => {
		void clipsCtrl.load(canShareClip);
		return () => clipsCtrl.destroy();
	});

	let searchQuery = $state('');
	let sortBy = $state<BookmarkSort>('new');

	const chapterMap = $derived(new Map(chapters.map((chapter) => [chapter.id, chapter])));
	const sortedBookmarks = $derived(
		sortBookmarks(filterBookmarks(bookmarks, chapterMap, searchQuery), chapterMap, sortBy)
	);
	const hasMultipleVersions = $derived(hasNonDefaultVersion(chapterVersions));

	async function handlePlayBookmark(bookmark: OfflineBookmark) {
		const target = bookmarkPlaybackTarget(bookmark, chapters, chapterVersions);
		if (!target) return;
		await playChapter({
			chapterId: target.chapterId,
			versionId: target.versionId,
			position: target.position,
			clipStart: target.clipStart,
			clipEnd: target.clipEnd,
			chapter: target.chapter,
			chapters,
			volume,
			book,
			version: target.version
		});
	}

	function openEditModal(bookmark: OfflineBookmark) {
		modals.bookmarkToEdit = bookmark;
		modals.editTarget = bookmarkEditTarget(
			bookmark,
			chapters,
			chapterVersions,
			volume?.title ?? null
		);
		modals.isEditModalOpen = true;
	}
</script>

<div
	class="overflow-hidden rounded-2xl border border-border/60 bg-card text-card-foreground shadow-sm"
>
	{#if bookmarks.length === 0}
		<Empty>
			<EmptyMedia variant="icon"><Bookmark class="h-7 w-7" aria-hidden="true" /></EmptyMedia>
			<EmptyHeader>
				<EmptyTitle>{strings.volume.bookmarksEmptyTitle}</EmptyTitle>
				<EmptyDescription>{strings.volume.bookmarksEmptyDesc}</EmptyDescription>
			</EmptyHeader>
		</Empty>
	{:else}
		{#if bookmarks.length > 2}
			<BookmarksToolbar bind:query={searchQuery} bind:sort={sortBy} />
		{/if}
		{#if sortedBookmarks.length === 0}
			<Empty>
				<EmptyDescription>{strings.common.notFound}</EmptyDescription>
			</Empty>
		{:else}
			<BookmarksList
				bookmarks={sortedBookmarks}
				{chapters}
				{volume}
				{hasMultipleVersions}
				clipState={clipStateFor}
				onPlay={handlePlayBookmark}
				onShare={handleShareBookmark}
				onToggleVisibility={toggleClipVisibility}
				onEdit={openEditModal}
				onDelete={(bookmark) => modals.openDelete(bookmark)}
			/>
		{/if}
	{/if}
</div>

<BookmarksTabModals {modals} clips={clipsCtrl} />
