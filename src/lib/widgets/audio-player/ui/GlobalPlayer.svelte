<script lang="ts">
	import { onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { audioStore } from '$lib/features/audio-player';
	import * as AudioPlayer from '$lib/widgets/audio-player/ui/player/index.js';
	import BroadcastReplayPausePrompt from '$lib/features/broadcasts/ui/BroadcastReplayPausePrompt.svelte';
	import {
		GlobalPlayerBookmarkModal,
		GlobalPlayerDesktopBar,
		GlobalPlayerDrawer,
		GlobalPlayerMomentsPopover,
		GlobalPlayerSeekArea,
		GlobalPlayerStatusBanner,
		GlobalPlayerTimecodeModal,
		GlobalPlayerUndoSeek,
		createGlobalPlayerBookmarks,
		createGlobalPlayerMoments,
		createGlobalPlayerProgram,
		isBroadcastPath,
		isClipPreviewHidden,
		playbackSourceOf,
		resolveBroadcastHref,
		resolveVolumeHref,
		type GlobalPlayerActions,
		type GlobalPlayerView
	} from '$lib/widgets/audio-player/ui/global-parts';

	let isDrawerOpen = $state(false);
	let drawerScrollY = 0;
	let isSpeedMenuOpen = $state(false);
	let isSubmitMomentModalOpen = $state(false);
	let dialogLayerOpen = $state(false);

	$effect(() => {
		if (typeof document === 'undefined') return;
		const sync = () => {
			dialogLayerOpen = Boolean(
				document.querySelector(
					'[role="dialog"], [role="alertdialog"], [data-slot="adaptive-drawer-stack"], dialog[open]'
				)
			);
		};
		sync();
		const observer = new MutationObserver(sync);
		observer.observe(document.body, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ['role', 'data-slot', 'open']
		});
		return () => observer.disconnect();
	});

	const isLiveBroadcast = $derived(Boolean(audioStore.currentTrack?.broadcastLive));
	const isBroadcast = $derived(Boolean(audioStore.currentTrack?.broadcastId));

	// ─── Controllers ────────────────────────────────────────────────────────────
	const program = createGlobalPlayerProgram({ getPathname: () => page.url.pathname });
	const moments = createGlobalPlayerMoments({
		getIsBroadcast: () => isBroadcast,
		getIsLiveBroadcast: () => isLiveBroadcast,
		getIsCommunityBroadcast: () => program.isCommunityBroadcast,
		getProgramTime: () => program.programTime,
		seekProgram: program.handleProgramBarSeek
	});
	const suppressSeekTooltip = $derived(
		isDrawerOpen ||
			isSpeedMenuOpen ||
			moments.isMomentsPanelOpen ||
			AudioPlayer.isAnyAudioPopoverOpen() ||
			dialogLayerOpen
	);
	const bookmarks = createGlobalPlayerBookmarks({
		getIsBroadcast: () => isBroadcast,
		getIsBroadcastHost: () => program.isBroadcastHost,
		getActiveMoments: () => moments.activeChapterMoments,
		isMomentLocked: (moment) => moments.isMomentLocked(moment)
	});

	function handleDrawerOpenChange(next: boolean) {
		if (next) {
			drawerScrollY = window.scrollY;
			return;
		}
		isSpeedMenuOpen = false;
		moments.setMomentsPanelOpen(false);
		requestAnimationFrame(() => window.scrollTo({ top: drawerScrollY, behavior: 'auto' }));
	}

	$effect(() => {
		if (typeof window === 'undefined') return;
		const media = window.matchMedia('(min-width: 768px)');
		const closeOnDesktop = () => {
			if (media.matches) isDrawerOpen = false;
		};
		closeOnDesktop();
		media.addEventListener('change', closeOnDesktop);
		return () => media.removeEventListener('change', closeOnDesktop);
	});

	// Shared clips drive the page's own mini-player; do not stack the full global
	// bar over it. Leaving the clip page brings the bar back for the same track.
	const hideClipPreviewBar = $derived(
		isClipPreviewHidden(audioStore.currentTrack?.clipPreview, page.url.pathname)
	);
	const hideChapterNavButtons = $derived(Boolean(page.data.hideChapterNavButtons));
	const isBroadcastPage = $derived(isBroadcastPath(page.url.pathname));
	const playbackSource = $derived(playbackSourceOf(isLiveBroadcast, isBroadcast));
	const showSourceBadge = $derived(playbackSource !== 'regular' || isBroadcastPage);
	const pageBroadcastKind = $derived((page.data as { kind?: string | null } | null)?.kind ?? null);
	const canSubmitTimecodes = $derived(
		Boolean(page.data.canSubmitTimecodes) && !isLiveBroadcast && pageBroadcastKind !== 'live'
	);

	onNavigate(() => {
		isDrawerOpen = false;
	});

	const broadcastHref = $derived(resolveBroadcastHref(audioStore.currentTrack));
	const volumeHref = $derived(
		resolveVolumeHref(audioStore.currentTrack, broadcastHref, page.url.pathname)
	);

	const view: GlobalPlayerView = $derived({
		track: audioStore.currentTrack,
		isLiveBroadcast,
		isBroadcast,
		isBroadcastHost: program.isBroadcastHost,
		hideChapterNavButtons,
		playbackSource,
		showSourceBadge,
		activeArtwork: moments.activeArtwork,
		volumeHref,
		hasProgramBar: program.hasProgramBar,
		programBar: program.programBar,
		programTime: program.programTime,
		programDuration: program.programDuration,
		programMarkers: program.programMarkers,
		showChapterTime: program.showChapterTime,
		moments: moments.activeChapterMoments,
		momentsPanelTitle: moments.momentsPanelTitle,
		hasMomentPanelContent: moments.hasMomentPanelContent,
		currentChapterMoment: moments.currentChapterMoment,
		showSpoilerMoments: moments.showSpoilerMoments,
		bookmarkMarkers: bookmarks.bookmarkMarkers,
		combinedSeekMarkers: bookmarks.combinedSeekMarkers,
		mostReplayed: program.mostReplayedBuckets,
		progress: audioStore.progress,
		playbackRate: audioStore.playbackRate,
		undoSeekAvailable: audioStore.undoSeekAvailable,
		lastSeekFrom: audioStore.lastSeekFrom,
		canSubmitTimecodes,
		canSeekMoments: !isLiveBroadcast || program.isBroadcastHost,
		isMomentsPanelOpen: moments.isMomentsPanelOpen,
		isSpeedMenuOpen,
		isMomentLocked: moments.isMomentLocked,
		momentDisplaySeconds: moments.momentDisplaySeconds
	});

	const actions: GlobalPlayerActions = {
		openBookmark: bookmarks.openBookmarkModal,
		openTimecode: () => (isSubmitMomentModalOpen = true),
		toggleTime: program.toggleTimeDisplay,
		toggleSpoilers: moments.toggleSpoilerMoments,
		seekMoment: moments.seekToMoment,
		seekProgram: program.handleProgramBarSeek,
		previewProgram: program.handleProgramBarPreview,
		undoSeek: () => audioStore.undoSeek(),
		dismissUndoSeek: () => audioStore.dismissUndoSeek(),
		setPlaybackRate: (rate) => audioStore.setPlaybackRate(rate),
		setMomentsPanelOpen: moments.setMomentsPanelOpen,
		setSpeedMenuOpen: (open) => (isSpeedMenuOpen = open)
	};
</script>

{#if audioStore.queue.length > 0 && !hideClipPreviewBar}
	<AudioPlayer.Root
		class="global-audio-player sticky bottom-0 z-40 w-full overflow-x-clip rounded-none border-0 bg-background p-0 shadow-[0_0px_6px_0px] shadow-muted/40 md:border"
	>
		<GlobalPlayerStatusBanner
			errorMessage={audioStore.isError ? audioStore.errorMessage : null}
			noticeMessage={audioStore.noticeMessage}
			onRetry={() => window.dispatchEvent(new CustomEvent('hedgehog:audio-retry'))}
			onDismissError={() => audioStore.setError(null)}
			onDismissNotice={() => audioStore.setNotice(null)}
		/>

		<GlobalPlayerSeekArea
			variant="overlay"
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
			suppressTooltip={suppressSeekTooltip}
			onSeek={actions.seekProgram}
			onPreview={actions.previewProgram}
		/>

		<GlobalPlayerDesktopBar {view} {actions} />

		<GlobalPlayerDrawer
			bind:open={isDrawerOpen}
			onOpenChange={handleDrawerOpenChange}
			{view}
			{actions}
		/>

		{#if !isDrawerOpen && moments.isMomentsPanelOpen && moments.hasMomentPanelContent}
			<GlobalPlayerMomentsPopover
				title={moments.momentsPanelTitle}
				moments={moments.activeChapterMoments}
				currentMoment={moments.currentChapterMoment}
				{isBroadcast}
				showSpoilers={moments.showSpoilerMoments}
				canSeek={!isLiveBroadcast || program.isBroadcastHost}
				undoSeekVisible={audioStore.undoSeekAvailable && audioStore.lastSeekFrom !== null}
				isMomentLocked={moments.isMomentLocked}
				momentDisplaySeconds={moments.momentDisplaySeconds}
				onSeek={moments.seekToMoment}
				onToggleSpoilers={moments.toggleSpoilerMoments}
				onClose={() => moments.setMomentsPanelOpen(false)}
			/>
		{/if}

		<!-- Undo seek badge lives outside the player root so it stays clickable
		     above the open drawer overlay. The zero-height sticky wrapper spans the
		     content column (not the viewport), so the badge is centred on the page
		     content regardless of the sidebar width. -->
		{#if !isDrawerOpen && !isLiveBroadcast && audioStore.undoSeekAvailable && audioStore.lastSeekFrom !== null}
			<GlobalPlayerUndoSeek
				variant="floating"
				lastSeekFrom={audioStore.lastSeekFrom}
				onUndo={() => audioStore.undoSeek()}
				onDismiss={() => audioStore.dismissUndoSeek()}
			/>
		{/if}
		<BroadcastReplayPausePrompt />
	</AudioPlayer.Root>
{/if}

<!-- Add Bookmark Dialog with visual timeline -->
<GlobalPlayerBookmarkModal
	bind:open={bookmarks.isBookmarkModalOpen}
	target={bookmarks.bookmarkTarget}
	saving={bookmarks.isSavingBookmark}
	saved={bookmarks.isBookmarkSaved}
	onSave={bookmarks.handleSaveBookmark}
	onClose={bookmarks.closeBookmarkModal}
/>

{#if canSubmitTimecodes && audioStore.currentTrack}
	<GlobalPlayerTimecodeModal bind:open={isSubmitMomentModalOpen} />
{/if}
