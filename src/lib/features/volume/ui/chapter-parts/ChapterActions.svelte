<script lang="ts">
	import type { ChapterRowModel } from './chapter-row';
	import ChapterLikeButton from './ChapterLikeButton.svelte';
	import ChapterCommentsButton from './ChapterCommentsButton.svelte';
	import ChapterDownloadButton from './ChapterDownloadButton.svelte';

	interface Props {
		row: ChapterRowModel;
		onlike: (e: MouseEvent) => void;
		oncomments: (e: MouseEvent) => void;
	}
	let { row, onlike, oncomments }: Props = $props();
</script>

<!-- Right section: likes, comments, downloads -->
<div class="relative z-10 flex shrink-0 items-center gap-1 pl-2 sm:gap-2">
	<ChapterLikeButton
		liked={row.liked}
		count={row.likeCount}
		disabled={!row.isAvailable}
		chapterTitle={row.chapter.title}
		onclick={onlike}
	/>
	<ChapterCommentsButton
		disabled={!row.isAvailable}
		chapterTitle={row.chapter.title}
		onclick={oncomments}
	/>
	{#if row.isAvailable}
		<ChapterDownloadButton chapter={row.chapter} version={row.downloadVersion} />
	{/if}
</div>
