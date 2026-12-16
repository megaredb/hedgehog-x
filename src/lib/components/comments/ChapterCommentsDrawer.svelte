<script lang="ts">
	import * as Drawer from '$lib/components/ui/drawer';
	import { Button } from '$lib/components/ui/button';
	import type { OfflineChapter } from '$lib/client/db';
	import TelegramComments from './TelegramComments.svelte';
	import { MessageSquare, X } from '@lucide/svelte';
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

<Drawer.Root bind:open shouldScaleBackground={false}>
	<Drawer.Content
		hideHandle
		class="z-[120] bg-background data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:h-dvh data-[vaul-drawer-direction=bottom]:max-h-dvh data-[vaul-drawer-direction=bottom]:rounded-none data-[vaul-drawer-direction=bottom]:border-t-0 md:bg-popover md:data-[vaul-drawer-direction=bottom]:mt-24 md:data-[vaul-drawer-direction=bottom]:h-auto md:data-[vaul-drawer-direction=bottom]:max-h-[85dvh] md:data-[vaul-drawer-direction=bottom]:rounded-t-xl md:data-[vaul-drawer-direction=bottom]:border-t"
	>
		<div
			class="mx-auto flex h-full w-full max-w-2xl flex-col px-4 sm:px-6"
			style="padding-top: max(env(safe-area-inset-top), 0.5rem);"
		>
			<div
				class="mx-auto mb-2 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/25 md:mt-1 md:h-1.5 md:w-[100px] md:bg-muted"
				aria-hidden="true"
			></div>

			<Drawer.Header
				class="flex shrink-0 flex-row items-start justify-between gap-3 border-b border-border/50 px-0 pt-0 pb-3 text-left"
			>
				<div class="min-w-0 flex-1 space-y-0.5">
					<div class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
						<MessageSquare class="h-3.5 w-3.5 shrink-0" />
						<span class="truncate">{strings.comments.discussionPrefix} • {volumeTitle}</span>
					</div>
					<Drawer.Title class="text-base leading-snug font-bold sm:text-lg">
						{chapter
							? strings.share.chapterOption(chapter.chapterNumber, chapter.title)
							: strings.comments.chapterCommentsFallback}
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
					onclick={() => (open = false)}
					aria-label={strings.common.close}
				>
					<X class="h-5 w-5" />
				</Button>
			</Drawer.Header>

			<div
				data-vaul-no-drag=""
				class="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-4 md:max-h-[68dvh]"
				style="padding-bottom: max(env(safe-area-inset-bottom), 1.5rem);"
			>
				{#if chapter}
					<TelegramComments discussion={chapter.telegramPostUrl} inDrawer={true} />
				{/if}
			</div>
		</div>
	</Drawer.Content>
</Drawer.Root>
