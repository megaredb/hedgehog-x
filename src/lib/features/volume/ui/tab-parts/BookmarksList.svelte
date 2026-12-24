<script lang="ts">
	import type { OfflineBookmark, OfflineChapter, OfflineVolume } from '$lib/features/offline-db';
	import type { BookmarkClipState } from './bookmarks-view';
	import BookmarkRow from './BookmarkRow.svelte';

	interface Props {
		bookmarks: OfflineBookmark[];
		chapters: OfflineChapter[];
		volume: OfflineVolume | undefined;
		hasMultipleVersions: boolean;
		clipState: (bookmark: OfflineBookmark) => BookmarkClipState;
		onPlay: (bookmark: OfflineBookmark) => void;
		onShare: (bookmark: OfflineBookmark) => void;
		onToggleVisibility: (bookmark: OfflineBookmark) => void;
		onEdit: (bookmark: OfflineBookmark) => void;
		onDelete: (bookmark: OfflineBookmark) => void;
	}

	let {
		bookmarks,
		chapters,
		volume,
		hasMultipleVersions,
		clipState,
		onPlay,
		onShare,
		onToggleVisibility,
		onEdit,
		onDelete
	}: Props = $props();

	const chapterById = $derived(new Map(chapters.map((chapter) => [chapter.id, chapter])));
</script>

<ul class="divide-y divide-border/40">
	{#each bookmarks as bookmark (bookmark.id)}
		{@const state = clipState(bookmark)}
		<BookmarkRow
			{bookmark}
			chapter={chapterById.get(bookmark.chapterId)}
			{volume}
			{hasMultipleVersions}
			shared={state.shared}
			copied={state.copied}
			sharing={state.sharing}
			onPlay={() => onPlay(bookmark)}
			onShare={() => onShare(bookmark)}
			onToggleVisibility={() => onToggleVisibility(bookmark)}
			onEdit={() => onEdit(bookmark)}
			onDelete={() => onDelete(bookmark)}
		/>
	{/each}
</ul>
