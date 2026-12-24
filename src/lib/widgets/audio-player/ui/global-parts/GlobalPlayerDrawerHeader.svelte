<script lang="ts">
	import { resolve } from '$app/paths';
	import { ChevronDown, Clock } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button/index.js';
	import * as Drawer from '$lib/shared/ui/drawer/index.js';
	import { strings } from '$lib/shared/constants';
	import GlobalPlayerSourceBadge from './GlobalPlayerSourceBadge.svelte';
	import type { GlobalPlayerActions, GlobalPlayerView } from './global-player-view';

	interface Props {
		view: GlobalPlayerView;
		actions: GlobalPlayerActions;
		onClose: () => void;
		onNavigate: () => void;
	}

	let { view, actions, onClose, onNavigate }: Props = $props();
</script>

<Drawer.Header
	class="grid shrink-0 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2 p-0 pb-2 text-center max-lg:landscape:pb-1"
>
	<Button
		type="button"
		variant="ghost"
		size="icon"
		class="h-11 w-11 rounded-full text-muted-foreground hover:text-foreground"
		onclick={onClose}
		aria-label={strings.player.collapsePlayerAria}
	>
		<ChevronDown class="h-6 w-6" />
	</Button>

	<div class="min-w-0 text-center">
		{#if view.isMomentsPanelOpen && view.hasMomentPanelContent}
			<Drawer.Title class="truncate text-sm font-semibold">
				{view.track?.title ?? strings.player.chapterFallback}
			</Drawer.Title>
			<Drawer.Description class="flex items-center justify-center gap-1.5 text-xs">
				{#if view.volumeHref}
					<a
						href={resolve(view.volumeHref as '/')}
						onclick={onNavigate}
						class="truncate text-muted-foreground hover:underline"
					>
						{view.track?.album ?? strings.player.volumeFallback}
					</a>
				{:else}
					<span class="truncate text-muted-foreground">
						{view.track?.album ?? strings.player.volumeFallback}
					</span>
				{/if}
				<GlobalPlayerSourceBadge source={view.playbackSource} visible={view.showSourceBadge} />
			</Drawer.Description>
		{:else}
			<div class="flex items-center justify-center gap-1.5">
				{#if view.volumeHref}
					<a
						href={resolve(view.volumeHref as '/')}
						onclick={onNavigate}
						class="min-w-0 truncate hover:underline"
					>
						<Drawer.Title
							class="truncate text-xs font-semibold tracking-wide text-muted-foreground uppercase"
						>
							{view.track?.album ?? strings.player.volumeFallback}
						</Drawer.Title>
					</a>
				{:else}
					<Drawer.Title
						class="truncate text-xs font-semibold tracking-wide text-muted-foreground uppercase"
					>
						{view.track?.album ?? strings.player.volumeFallback}
					</Drawer.Title>
				{/if}
				<span class="shrink-0">
					<GlobalPlayerSourceBadge source={view.playbackSource} visible={view.showSourceBadge} />
				</span>
			</div>
			<Drawer.Description class="sr-only">
				{view.track?.title ?? strings.player.chapterFallback}
			</Drawer.Description>
		{/if}
	</div>

	<div class="flex items-center justify-end">
		{#if view.canSubmitTimecodes}
			<Button
				type="button"
				variant="ghost"
				size="icon"
				class="h-11 w-11 rounded-full text-muted-foreground hover:text-foreground"
				onclick={actions.openTimecode}
				aria-label="Предложить таймкод"
			>
				<Clock class="h-5 w-5" />
			</Button>
		{/if}
	</div>
</Drawer.Header>
