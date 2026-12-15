<script lang="ts">
	import * as Drawer from '$lib/components/ui/drawer';
	import type { OfflineChapter } from '$lib/client/db';
	import TelegramComments from './TelegramComments.svelte';
	import { MessageSquare } from '@lucide/svelte';
	import { strings } from '$lib/constants/strings';

	interface Props {
		open: boolean;
		chapter: OfflineChapter | null;
		volumeTitle?: string;
	}

	let {
		open = $bindable(false),
		chapter,
		volumeTitle = strings.comments.volumeFallback
	}: Props = $props();
</script>

<Drawer.Root bind:open>
	<Drawer.Content class="max-h-[85dvh]">
		<div class="mx-auto w-full max-w-2xl px-4 py-4 sm:px-6">
			<Drawer.Header class="px-0 pt-0 text-left">
				<div class="flex items-center gap-2 text-xs font-medium text-muted-foreground">
					<MessageSquare class="h-3.5 w-3.5" />
					<span>{strings.comments.discussionPrefix} • {volumeTitle}</span>
				</div>
				<Drawer.Title class="text-lg font-bold">
					{chapter
						? strings.share.chapterOption(chapter.chapterNumber, chapter.title)
						: strings.comments.chapterCommentsFallback}
				</Drawer.Title>
				<Drawer.Description class="text-xs">
					{strings.comments.syncWithTelegramDesc}
				</Drawer.Description>
			</Drawer.Header>

			<div
				data-vaul-no-drag
				class="mt-4 max-h-[60dvh] overflow-y-auto overscroll-contain pb-6"
			>
				{#if chapter}
					<TelegramComments discussion={chapter.telegramPostUrl} inDrawer={true} />
				{/if}
			</div>
		</div>
	</Drawer.Content>
</Drawer.Root>
