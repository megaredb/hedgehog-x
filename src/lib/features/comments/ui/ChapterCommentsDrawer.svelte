<script lang="ts">
	import * as Drawer from '$lib/shared/ui/drawer';
	import { Button } from '$lib/shared/ui/button';
	import type { OfflineChapter } from '$lib/features/offline-db';
	import TelegramComments from '$lib/features/comments/ui/TelegramComments.svelte';
	import { MessageSquare, X } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';

	interface Props {
		open: boolean;
		chapter: OfflineChapter | null;
		volumeTitle?: string;
		/** Version-specific Telegram post. Falls back to the chapter link for the default voice. */
		telegramPostUrl?: string | null;
	}

	let {
		open = $bindable(false),
		chapter,
		volumeTitle = strings.comments.volumeFallback,
		telegramPostUrl = undefined
	}: Props = $props();

	let isDesktop = $state(false);
	let scrollContainer = $state<HTMLDivElement | null>(null);
	let stickToBottom = true;
	let isAutoScrolling = false;

	$effect(() => {
		if (typeof window === 'undefined') return;
		const media = window.matchMedia('(min-width: 768px)');
		const update = () => {
			isDesktop = media.matches;
		};
		update();
		media.addEventListener('change', update);
		return () => media.removeEventListener('change', update);
	});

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
		const distanceFromBottom =
			scrollContainer.scrollHeight - scrollContainer.scrollTop - scrollContainer.clientHeight;
		stickToBottom = distanceFromBottom <= 60;
	}
</script>

<Drawer.Root bind:open direction={isDesktop ? 'right' : 'bottom'} shouldScaleBackground={false}>
	<Drawer.Content
		hideHandle
		class="z-120 bg-background data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:h-dvh data-[vaul-drawer-direction=bottom]:max-h-dvh data-[vaul-drawer-direction=bottom]:rounded-none data-[vaul-drawer-direction=bottom]:border-t-0 data-[vaul-drawer-direction=right]:h-dvh data-[vaul-drawer-direction=right]:w-full data-[vaul-drawer-direction=right]:rounded-none data-[vaul-drawer-direction=right]:border-l data-[vaul-drawer-direction=right]:shadow-2xl data-[vaul-drawer-direction=right]:sm:max-w-130 data-[vaul-drawer-direction=right]:md:rounded-l-2xl"
	>
		<div
			class="flex h-full w-full flex-col"
			style="padding-top: max(env(safe-area-inset-top), 0.5rem);"
		>
			<div
				class="mx-auto mb-2 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/25 md:hidden"
				aria-hidden="true"
			></div>

			<Drawer.Header
				class="flex shrink-0 flex-row items-start justify-between gap-3 border-b border-border/50 px-4 pt-0 pb-3 text-left sm:px-5"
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
				bind:this={scrollContainer}
				onscroll={handleScroll}
				data-vaul-no-drag=""
				class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-0 pt-2 sm:px-2"
				style="padding-bottom: max(env(safe-area-inset-bottom), 1rem);"
			>
				{#if chapter}
					<TelegramComments
						discussion={telegramPostUrl === undefined ? chapter.telegramPostUrl : telegramPostUrl}
						edgeToEdge={true}
						onContentResize={scrollToBottom}
					/>
				{/if}
			</div>
		</div>
	</Drawer.Content>
</Drawer.Root>
