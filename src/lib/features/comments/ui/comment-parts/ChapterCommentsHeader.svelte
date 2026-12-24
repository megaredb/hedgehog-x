<script lang="ts">
	import * as Drawer from '$lib/shared/ui/drawer';
	import { Button } from '$lib/shared/ui/button';
	import { MessageSquare, X } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { chapterCommentsTitle } from './chapterComments';

	let {
		volumeTitle,
		chapter,
		onClose
	}: {
		volumeTitle: string;
		chapter: { chapterNumber: number; title: string } | null;
		onClose: () => void;
	} = $props();
</script>

<Drawer.Header
	class="flex shrink-0 flex-row items-start justify-between gap-3 border-b border-border/50 px-4 pt-0 pb-3 text-left sm:px-5"
>
	<div class="min-w-0 flex-1 space-y-0.5">
		<div class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
			<MessageSquare class="h-3.5 w-3.5 shrink-0" />
			<span class="truncate">{strings.comments.discussionPrefix} • {volumeTitle}</span>
		</div>
		<Drawer.Title class="text-base leading-snug font-bold sm:text-lg">
			{chapterCommentsTitle(chapter)}
		</Drawer.Title>
		<Drawer.Description class="text-xs">
			{strings.comments.syncWithTelegramDesc}
		</Drawer.Description>
	</div>

	<Button
		type="button"
		variant="ghost"
		size="icon"
		class="h-11 w-11 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
		onclick={onClose}
		aria-label={strings.common.close}
	>
		<X class="h-5 w-5" />
	</Button>
</Drawer.Header>
