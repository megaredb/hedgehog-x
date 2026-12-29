<script lang="ts">
	import { Bookmark as BookmarkIcon, ListMusic } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button/index.js';
	import * as AudioPlayer from '$lib/widgets/audio-player/ui/player/index.js';
	import { strings } from '$lib/shared/constants';
	import { formatPlaybackRate } from '$lib/shared/settings';
	import { cn } from '$lib/shared/lib/utils';
	import GlobalPlayerSpeedPopover from './GlobalPlayerSpeedPopover.svelte';
	import GlobalPlayerMomentsPanel from './GlobalPlayerMomentsPanel.svelte';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import type { GlobalPlayerActions, GlobalPlayerView } from './global-player-view';

	interface Props {
		view: GlobalPlayerView;
		actions: GlobalPlayerActions;
	}

	let { view, actions }: Props = $props();

	const showSpeedControls = $derived(!view.isLiveBroadcast || view.isBroadcastHost);
</script>

<div class="relative mt-2 max-lg:landscape:mt-1.5">
	<GlobalPlayerSpeedPopover
		open={showSpeedControls && view.isSpeedMenuOpen}
		playbackRate={view.playbackRate}
		onSelect={(rate) => {
			actions.setPlaybackRate(rate);
			actions.setSpeedMenuOpen(false);
		}}
		onClose={() => actions.setSpeedMenuOpen(false)}
	/>

	<div
		class="flex items-center justify-around gap-1 rounded-[1.75rem] border border-border/50 bg-muted/40 px-2 py-1.5 backdrop-blur-sm transition-colors max-lg:landscape:py-1 [&_button:active]:bg-muted/70"
	>
		{#if showSpeedControls}
			<Button
				type="button"
				variant="ghost"
				size="sm"
				class={cn(
					'h-11 min-w-11 px-2.5 font-mono text-xs font-semibold tabular-nums max-lg:landscape:h-9',
					view.isSpeedMenuOpen || Math.abs(view.playbackRate - 1) > 0.01
						? 'bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary'
						: 'text-muted-foreground hover:text-foreground'
				)}
				onclick={() => actions.setSpeedMenuOpen(!view.isSpeedMenuOpen)}
				aria-label={strings.player.speedAria(Math.round(view.playbackRate * 100))}
				aria-expanded={view.isSpeedMenuOpen}
			>
				{formatPlaybackRate(view.playbackRate)}
			</Button>

			<AudioPlayer.SleepTimer
				variant="ghost"
				class="flex min-h-11 min-w-11 rounded-xl text-muted-foreground hover:text-foreground max-lg:landscape:min-h-9 max-lg:landscape:min-w-9"
			/>
		{/if}

		{#if view.hasMomentPanelContent}
			<Button
				type="button"
				variant="ghost"
				size="sm"
				class={cn(
					'h-11 gap-1.5 px-3 max-lg:landscape:h-9',
					view.isMomentsPanelOpen
						? 'bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary'
						: 'text-muted-foreground hover:text-foreground'
				)}
				onclick={() => {
					actions.setMomentsPanelOpen(!view.isMomentsPanelOpen);
					actions.setSpeedMenuOpen(false);
				}}
				aria-label={view.momentsPanelTitle}
				aria-expanded={view.isMomentsPanelOpen}
			>
				<ListMusic class="h-4 w-4 shrink-0" />
				<span class="font-mono text-xs font-semibold tabular-nums">
					{view.moments.length}
				</span>
			</Button>
		{/if}

		<Button
			type="button"
			variant="ghost"
			size="icon"
			class="h-11 w-11 text-muted-foreground hover:text-foreground max-lg:landscape:h-9 max-lg:landscape:w-9"
			onclick={actions.openBookmark}
			aria-label={strings.player.addBookmark}
		>
			<BookmarkIcon class="h-5 w-5" />
		</Button>

		{#if !view.isLiveBroadcast}
			<AudioPlayer.Download
				variant="ghost"
				class="min-h-11 min-w-11 rounded-xl text-muted-foreground hover:text-foreground max-lg:landscape:min-h-9 max-lg:landscape:min-w-9"
			/>
		{/if}
	</div>
</div>

<BottomDrawer
	open={view.isMomentsPanelOpen && view.hasMomentPanelContent}
	title={view.momentsPanelTitle}
	onCloseRequest={() => actions.setMomentsPanelOpen(false)}
	onResizeClose={() => actions.setMomentsPanelOpen(false)}
>
	<GlobalPlayerMomentsPanel
		title={view.momentsPanelTitle}
		moments={view.moments}
		currentMoment={view.currentChapterMoment}
		isBroadcast={view.isBroadcast}
		showSpoilers={view.showSpoilerMoments}
		canSeek={view.canSeekMoments}
		listClass="min-h-0 flex-1"
		isMomentLocked={view.isMomentLocked}
		momentDisplaySeconds={view.momentDisplaySeconds}
		onSeek={actions.seekMoment}
		onToggleSpoilers={actions.toggleSpoilers}
		onClose={() => actions.setMomentsPanelOpen(false)}
	/>
</BottomDrawer>
