<script lang="ts">
	import type { OfflineChapter } from '$lib/features/offline-db';
	import type { ChapterRowModel } from './chapter-row';
	import ChapterRow from './ChapterRow.svelte';

	interface Props {
		rows: ChapterRowModel[];
		onplay: (chapter: OfflineChapter) => void;
		onlike: (e: MouseEvent, chapter: OfflineChapter) => void;
		oncomments: (e: MouseEvent, chapter: OfflineChapter) => void;
		onrowclick: (e: MouseEvent, chapter: OfflineChapter) => void;
		onpointerdown: (e: PointerEvent, chapter: OfflineChapter) => void;
		onpointermove: (e: PointerEvent, chapter: OfflineChapter) => void;
		onpointerup: (e: PointerEvent, chapter: OfflineChapter) => void;
		onpointercancel: (e: PointerEvent, chapter: OfflineChapter) => void;
	}
	let {
		rows,
		onplay,
		onlike,
		oncomments,
		onrowclick,
		onpointerdown,
		onpointermove,
		onpointerup,
		onpointercancel
	}: Props = $props();
</script>

<ul class="divide-y divide-border/40">
	{#each rows as row (row.chapter.id)}
		<ChapterRow
			{row}
			{onplay}
			{onlike}
			{oncomments}
			{onrowclick}
			{onpointerdown}
			{onpointermove}
			{onpointerup}
			{onpointercancel}
		/>
	{/each}
</ul>
