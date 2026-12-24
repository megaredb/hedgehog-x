<script lang="ts">
	import { Bookmark as BookmarkIcon, Clock, ListMusic } from '@lucide/svelte';
	import * as Tooltip from '$lib/shared/ui/tooltip/index.js';
	import { Button } from '$lib/shared/ui/button/index.js';
	import * as AudioPlayer from '$lib/widgets/audio-player/ui/player/index.js';
	import { strings } from '$lib/shared/constants';
	import GlobalPlayerTrackSummary from './GlobalPlayerTrackSummary.svelte';
	import GlobalPlayerTimeDisplay from './GlobalPlayerTimeDisplay.svelte';
	import GlobalPlayerTransportControls from './GlobalPlayerTransportControls.svelte';
	import type { GlobalPlayerActions, GlobalPlayerView } from './global-player-view';

	interface Props {
		view: GlobalPlayerView;
		actions: GlobalPlayerActions;
	}

	let { view, actions }: Props = $props();
</script>

<div class="player-desktop hidden px-4 py-2 md:block">
	<AudioPlayer.ControlBar
		class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3"
	>
		<div class="flex min-w-0 items-center gap-1.5">
			<GlobalPlayerTrackSummary
				variant="desktop"
				track={view.track}
				volumeHref={view.volumeHref}
				playbackSource={view.playbackSource}
				showSourceBadge={view.showSourceBadge}
			/>
			<Tooltip.Root>
				<Tooltip.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							variant="ghost"
							size="icon"
							class="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
							onclick={actions.openBookmark}
							aria-label={strings.player.addBookmark}
						>
							<BookmarkIcon class="h-4 w-4" />
						</Button>
					{/snippet}
				</Tooltip.Trigger>
				<Tooltip.Content sideOffset={6} class="z-110">
					{strings.player.addBookmark}
				</Tooltip.Content>
			</Tooltip.Root>
			{#if view.hasMomentPanelContent}
				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								type="button"
								variant={view.isMomentsPanelOpen ? 'secondary' : 'ghost'}
								size="icon"
								class="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
								onclick={() => actions.setMomentsPanelOpen(!view.isMomentsPanelOpen)}
								aria-label={`${view.momentsPanelTitle} (${view.moments.length})`}
								aria-expanded={view.isMomentsPanelOpen}
							>
								<ListMusic class="h-4 w-4" />
							</Button>
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content sideOffset={6} class="z-110">
						{view.momentsPanelTitle} ({view.moments.length})
					</Tooltip.Content>
				</Tooltip.Root>
			{/if}
			{#if view.canSubmitTimecodes}
				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								type="button"
								variant="ghost"
								size="icon"
								class="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
								onclick={actions.openTimecode}
								aria-label="Предложить таймкод"
							>
								<Clock class="h-4 w-4" />
							</Button>
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content sideOffset={6} class="z-110">Предложить таймкод</Tooltip.Content>
				</Tooltip.Root>
			{/if}
		</div>

		<div class="flex shrink-0 items-center justify-center">
			<div class="flex items-center justify-center gap-2 lg:gap-3">
				<GlobalPlayerTimeDisplay
					class="w-12 shrink-0 text-right lg:w-16"
					hasProgramBar={view.hasProgramBar}
					programTime={view.programTime}
					programDuration={view.programDuration}
					showChapterTime={view.showChapterTime}
					onToggleTime={view.hasProgramBar ? actions.toggleTime : null}
				/>
				<GlobalPlayerTransportControls
					variant="desktop"
					isLiveBroadcast={view.isLiveBroadcast}
					isBroadcastHost={view.isBroadcastHost}
					isBroadcast={view.isBroadcast}
					hideChapterNavButtons={view.hideChapterNavButtons}
				/>
				<GlobalPlayerTimeDisplay
					class="w-12 shrink-0 text-left lg:w-16"
					hasProgramBar={view.hasProgramBar}
					programTime={view.programTime}
					programDuration={view.programDuration}
					showChapterTime={view.showChapterTime}
					onToggleTime={view.hasProgramBar ? actions.toggleTime : null}
					remaining
				/>
			</div>
		</div>

		<div class="flex min-w-0 items-center justify-end gap-1.5 lg:gap-2">
			{#if !view.isLiveBroadcast || view.isBroadcastHost}
				{#if !view.isLiveBroadcast}<AudioPlayer.Download />{/if}
				<AudioPlayer.SleepTimer />
				<AudioPlayer.Speed />
			{/if}
			<AudioPlayer.Volume />
		</div>
	</AudioPlayer.ControlBar>
</div>
