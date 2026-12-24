<script lang="ts">
	import * as Drawer from '$lib/shared/ui/drawer';
	import type { OfflineChapter } from '$lib/features/offline-db';
	import { strings } from '$lib/shared/constants';
	import {
		ChapterCommentsBody,
		ChapterCommentsHeader
	} from '$lib/features/comments/ui/comment-parts';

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

			<ChapterCommentsHeader
				{volumeTitle}
				{chapter}
				onClose={() => {
					open = false;
				}}
			/>

			<ChapterCommentsBody {open} {chapter} {telegramPostUrl} />
		</div>
	</Drawer.Content>
</Drawer.Root>
