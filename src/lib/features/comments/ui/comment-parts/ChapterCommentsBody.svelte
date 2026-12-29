<script lang="ts">
	import type { OfflineChapter } from '$lib/features/offline-db';
	import TelegramComments from './TelegramComments.svelte';
	import { chapterCommentsDiscussionUrl, isCommentsNearBottom } from './chapterComments';

	let {
		open,
		chapter,
		telegramPostUrl
	}: {
		open: boolean;
		chapter: OfflineChapter | null;
		telegramPostUrl?: string | null;
	} = $props();

	let scrollContainer = $state<HTMLDivElement | null>(null);
	let stickToBottom = true;
	let isAutoScrolling = false;

	$effect(() => {
		const isOpen = open;
		const chapterId = chapter?.id;
		void chapterId;
		if (isOpen) {
			stickToBottom = true;
			requestAnimationFrame(scrollToBottom);
		}
	});

	function scrollToBottom() {
		if (!scrollContainer || !stickToBottom) return;
		isAutoScrolling = true;
		scrollContainer.scrollTop = scrollContainer.scrollHeight;
		requestAnimationFrame(() => {
			isAutoScrolling = false;
		});
	}

	function handleScroll() {
		if (!scrollContainer || isAutoScrolling) return;
		stickToBottom = isCommentsNearBottom(scrollContainer);
	}

	const discussion = $derived(chapterCommentsDiscussionUrl(chapter, telegramPostUrl));
</script>

<div
	bind:this={scrollContainer}
	onscroll={handleScroll}
	data-vaul-no-drag=""
	class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-0 pt-2 sm:px-2"
	style="padding-bottom: max(env(safe-area-inset-bottom), 1rem);"
>
	{#if chapter}
		<TelegramComments {discussion} edgeToEdge={true} onContentResize={scrollToBottom} />
	{/if}
</div>
