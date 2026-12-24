<script lang="ts">
	import TelegramComments from '$lib/features/comments/ui/TelegramComments.svelte';
	import type { OfflineChapter } from '$lib/features/offline-db';
	import { strings } from '$lib/shared/constants';
	import { isDiscussionNearBottom } from '$lib/features/volume/model';

	interface Props {
		active: boolean;
		chapter: Pick<OfflineChapter, 'chapterNumber' | 'title' | 'telegramPostUrl'> | null;
	}

	let { active, chapter }: Props = $props();

	let discussionScrollEl = $state<HTMLDivElement | null>(null);
	let stickDiscussionToBottom = true;
	let isDiscussionAutoScrolling = false;

	$effect(() => {
		if (!active) return;
		stickDiscussionToBottom = true;
		requestAnimationFrame(scrollDiscussionToBottom);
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
		stickDiscussionToBottom = isDiscussionNearBottom(
			discussionScrollEl.scrollHeight,
			discussionScrollEl.scrollTop,
			discussionScrollEl.clientHeight
		);
	}
</script>

<div
	class="-mx-4 rounded-none border-y border-border/60 bg-card py-4 shadow-sm sm:mx-0 sm:rounded-2xl sm:border sm:p-6"
>
	<div class="mb-3 flex items-center justify-between px-4 sm:mb-4 sm:px-0">
		<div>
			<h2 class="text-lg font-bold text-foreground">{strings.volume.discussionTitle}</h2>
			{#if chapter}
				<p class="text-xs text-muted-foreground">
					{strings.volume.discussionSubtitle(chapter.chapterNumber, chapter.title)}
				</p>
			{/if}
		</div>
	</div>
	{#if active}
		<div
			bind:this={discussionScrollEl}
			onscroll={handleDiscussionScroll}
			class="max-h-[75dvh] overflow-y-auto overscroll-contain"
		>
			<TelegramComments
				discussion={chapter?.telegramPostUrl}
				edgeToEdge={true}
				onContentResize={scrollDiscussionToBottom}
			/>
		</div>
	{/if}
</div>
