<script lang="ts">
	import GlobalPlayerSeekArea from './GlobalPlayerSeekArea.svelte';
	import GlobalPlayerTimeDisplay from './GlobalPlayerTimeDisplay.svelte';
	import GlobalPlayerTransportControls from './GlobalPlayerTransportControls.svelte';
	import GlobalPlayerDrawerActions from './GlobalPlayerDrawerActions.svelte';
	import GlobalPlayerUndoSeek from './GlobalPlayerUndoSeek.svelte';
	import type { GlobalPlayerActions, GlobalPlayerView } from './global-player-view';

	interface Props {
		view: GlobalPlayerView;
		actions: GlobalPlayerActions;
	}

	let { view, actions }: Props = $props();
</script>

<!-- Fixed bottom control deck: zero layout shift -->
<div class="flex shrink-0 flex-col max-lg:landscape:justify-center">
	<!-- Reserved fixed-height slot for undo-seek pill (never shifts surrounding UI) -->
	<div class="relative flex h-16 shrink-0 items-end justify-center pb-4 max-lg:landscape:h-14">
		{#if (!view.isLiveBroadcast || view.isBroadcastHost) && view.undoSeekAvailable && view.lastSeekFrom !== null}
			<GlobalPlayerUndoSeek
				variant="inline"
				lastSeekFrom={view.lastSeekFrom}
				onUndo={actions.undoSeek}
				onDismiss={actions.dismissUndoSeek}
			/>
		{/if}
	</div>

	<!-- Seek bar + time display -->
	<GlobalPlayerSeekArea
		variant="drawer"
		programBar={view.programBar}
		programTime={view.programTime}
		programMarkers={view.programMarkers}
		spoilersHidden={!view.showSpoilerMoments}
		isLiveBroadcast={view.isLiveBroadcast}
		isBroadcastHost={view.isBroadcastHost}
		isBroadcast={view.isBroadcast}
		progress={view.progress}
		bookmarkMarkers={view.bookmarkMarkers}
		combinedSeekMarkers={view.combinedSeekMarkers}
		mostReplayed={view.mostReplayed}
		onSeek={actions.seekProgram}
		onPreview={actions.previewProgram}
	/>
	<div
		class="-mt-1 flex items-center justify-between px-0.5 font-mono text-xs text-muted-foreground tabular-nums"
	>
		<GlobalPlayerTimeDisplay
			class="text-xs tabular-nums"
			hasProgramBar={view.hasProgramBar}
			programTime={view.programTime}
			programDuration={view.programDuration}
			showChapterTime={view.showChapterTime}
			onToggleTime={view.hasProgramBar ? actions.toggleTime : null}
		/>
		<GlobalPlayerTimeDisplay
			class="text-xs tabular-nums"
			hasProgramBar={view.hasProgramBar}
			programTime={view.programTime}
			programDuration={view.programDuration}
			showChapterTime={view.showChapterTime}
			onToggleTime={view.hasProgramBar ? actions.toggleTime : null}
			remaining
		/>
	</div>

	<!-- Main playback controls -->
	<div class="mt-1">
		<GlobalPlayerTransportControls
			variant="drawer"
			isLiveBroadcast={view.isLiveBroadcast}
			isBroadcastHost={view.isBroadcastHost}
			isBroadcast={view.isBroadcast}
			hideChapterNavButtons={view.hideChapterNavButtons}
		/>
	</div>

	<!-- Secondary action dock + non-shifting floating speed popover -->
	<GlobalPlayerDrawerActions {view} {actions} />
</div>
