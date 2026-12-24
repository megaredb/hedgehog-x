<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { onNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { audioStore } from '$lib/features/audio-player';
	import * as AudioPlayer from '$lib/widgets/audio-player/ui/player/index.js';
	import BookmarkEditorModal, {
		type BookmarkEditorTarget,
		type BookmarkSavePayload
	} from '$lib/features/bookmarks/ui/BookmarkEditorModal.svelte';
	import MomentSubmissionModal from '$lib/features/moments/ui/MomentSubmissionModal.svelte';
	import { db, useDexie } from '$lib/features/offline-db';
	import { audioVersionKey, broadcastProgressKey } from '$lib/entities/audio';
	import { bookmarkService } from '$lib/features/services';
	import { forceOffline } from '$lib/features/client';
	import { readBroadcastProgramBar, readBroadcastReplayTrackMeta } from '$lib/entities/broadcast';
	import type { BroadcastProgressMarker, BroadcastProgramMoment } from '$lib/entities/broadcast';
	import BroadcastReplayPausePrompt from '$lib/features/broadcasts/ui/BroadcastReplayPausePrompt.svelte';
	import { strings } from '$lib/shared/constants';
	import { untrack } from 'svelte';
	import {
		GlobalPlayerDesktopBar,
		GlobalPlayerDrawer,
		GlobalPlayerMomentsPanel,
		GlobalPlayerSeekArea,
		GlobalPlayerStatusBanner,
		GlobalPlayerUndoSeek,
		buildBookmarkMarkers,
		buildCombinedSeekMarkers,
		buildScheduledArtworks,
		findCurrentChapterMoment,
		isBroadcastPath,
		isClipPreviewHidden,
		isGlobalPlayerMomentLocked,
		momentDisplaySeconds as getMomentDisplaySeconds,
		mostReplayedChapterKey as getMostReplayedChapterKey,
		parseMostReplayedBuckets,
		pickActiveArtwork,
		pickActiveChapterMoments,
		playbackSourceOf,
		resolveProgramTime,
		resolveReachedMomentSeconds,
		resolveReplaySeekPosition,
		toBroadcastMoments,
		type GlobalPlayerActions,
		type GlobalPlayerMoment,
		type GlobalPlayerScheduledArtwork,
		type GlobalPlayerView
	} from '$lib/widgets/audio-player/ui/global-parts';

	let isDrawerOpen = $state(false);
	let drawerScrollY = 0;
	let isSpeedMenuOpen = $state(false);
	let isMomentsPanelOpen = $state(false);
	let showSpoilerMoments = $state(false);
	let isSubmitMomentModalOpen = $state(false);
	let isBookmarkModalOpen = $state(false);
	let bookmarkTarget = $state<BookmarkEditorTarget | null>(null);
	let isSavingBookmark = $state(false);
	let isBookmarkSaved = $state(false);
	let mostReplayedBuckets = $state<number[] | null>(null);
	let fetchedArtworks = $state<GlobalPlayerScheduledArtwork[]>([]);
	let fetchedMoments = $state<GlobalPlayerMoment[]>([]);
	let fetchedMomentsKey = $state('');
	let showChapterTime = $state(false);
	let lastProgramBarKey: string | null = null;
	let hostWasPlaying: boolean | null = null;
	let hostSeekTimer: ReturnType<typeof setTimeout> | null = null;
	let pendingHostSeek: number | null = null;
	let lastMomentsTrackKey = '';

	function handleDrawerOpenChange(next: boolean) {
		if (next) {
			drawerScrollY = window.scrollY;
			return;
		}
		isSpeedMenuOpen = false;
		isMomentsPanelOpen = false;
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
	const isLiveBroadcast = $derived(Boolean(audioStore.currentTrack?.broadcastLive));
	const isBroadcast = $derived(Boolean(audioStore.currentTrack?.broadcastId));
	// Shared clips drive the page's own mini-player; do not stack the full global
	// bar over it. Leaving the clip page brings the bar back for the same track.
	const hideClipPreviewBar = $derived(
		isClipPreviewHidden(audioStore.currentTrack?.clipPreview, page.url.pathname)
	);
	const mostReplayedChapterKey = $derived(getMostReplayedChapterKey(audioStore.currentTrack));

	$effect(() => {
		const key = mostReplayedChapterKey;
		if (!key) {
			mostReplayedBuckets = null;
			return;
		}
		const separator = key.lastIndexOf('::');
		const chapterId = key.slice(0, separator);
		const versionId = key.slice(separator + 2);
		const controller = new AbortController();
		mostReplayedBuckets = null;
		void fetch(
			'/api/chapters/' +
				encodeURIComponent(chapterId) +
				'/most-replayed?versionId=' +
				encodeURIComponent(versionId),
			{ signal: controller.signal }
		)
			.then(async (response) => {
				if (!response.ok) return null;
				return (await response.json()) as unknown;
			})
			.then((payload) => {
				if (controller.signal.aborted) return;
				mostReplayedBuckets = parseMostReplayedBuckets(payload);
			})
			.catch(() => {});
		return () => controller.abort();
	});
	const isBroadcastHost = $derived(
		isLiveBroadcast && Boolean(audioStore.currentTrack?.broadcastHost)
	);
	const programBar = $derived(readBroadcastProgramBar(audioStore.currentTrack));
	const hasProgramBar = $derived(Boolean(programBar));
	const programMarkers = $derived.by<BroadcastProgressMarker[]>(() => {
		const raw = audioStore.currentTrack?.broadcastProgressMarkers;
		return Array.isArray(raw) ? (raw as BroadcastProgressMarker[]) : [];
	});
	const broadcastProgramMoments = $derived.by<BroadcastProgramMoment[]>(() => {
		const raw = audioStore.currentTrack?.broadcastProgramMoments;
		return Array.isArray(raw) ? (raw as BroadcastProgramMoment[]) : [];
	});
	const isCommunityBroadcast = $derived(audioStore.currentTrack?.broadcastIsCommunity === true);
	const programTime = $derived(
		resolveProgramTime({
			bar: programBar,
			track: audioStore.currentTrack,
			currentTime: audioStore.currentTime,
			replayGap: audioStore.replayGap
		})
	);
	const programDuration = $derived(programBar?.programDurationSeconds ?? 0);

	const programBarKey = $derived(
		programBar ? programBar.broadcastId + ':' + programBar.mode : null
	);

	$effect(() => {
		const key = programBarKey;
		if (key === lastProgramBarKey) return;
		lastProgramBarKey = key;
		showChapterTime = false;
	});

	function toggleTimeDisplay() {
		if (!hasProgramBar) return;
		showChapterTime = !showChapterTime;
	}

	function handleProgramBarPreview(programSeconds: number | null) {
		const bar = programBar;
		if (!bar) return;
		window.dispatchEvent(
			new CustomEvent('broadcast:program-preview', {
				detail: {
					broadcastId: bar.broadcastId,
					mode: bar.mode,
					programTimeSeconds: programSeconds
				}
			})
		);
	}

	function handleProgramBarSeek(programSeconds: number) {
		const bar = programBar;
		const track = audioStore.currentTrack;
		if (!bar || !track || !bar.canSeek || typeof window === 'undefined') return;
		const broadcastId = String(track.broadcastId ?? bar.broadcastId);
		window.dispatchEvent(
			new CustomEvent('broadcast:program-seek', {
				detail: { broadcastId, mode: bar.mode, programTimeSeconds: programSeconds }
			})
		);
		if (bar.mode !== 'replay' || page.url.pathname === '/broadcasts/' + broadcastId) return;
		// Outside the broadcast page the page-controller is absent: at least allow a local seek
		// inside the currently loaded replay segment.
		const audioPosition = resolveReplaySeekPosition(bar, track, programSeconds);
		if (audioPosition !== null) audioStore.seek(audioPosition, false);
	}

	async function postHostPlayback(playing: boolean, position?: number) {
		const id = audioStore.currentTrack?.broadcastId;
		if (!isBroadcastHost || typeof id !== 'string') return;
		const targetPosition =
			typeof position === 'number' && Number.isFinite(position) ? position : audioStore.currentTime;
		const clockSkewMs =
			typeof audioStore.currentTrack?.clockSkewMs === 'number' &&
			Number.isFinite(audioStore.currentTrack.clockSkewMs)
				? audioStore.currentTrack.clockSkewMs
				: 0;
		audioStore.updateTrackMetadata({
			broadcastPlaybackPosition: targetPosition,
			broadcastPlaybackUpdatedAt: Date.now() - clockSkewMs,
			broadcastPlaybackPlaying: playing
		});
		try {
			const res = await fetch('/api/broadcasts/' + id + '/host', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				keepalive: true,
				body: JSON.stringify({
					action: 'seek',
					positionSeconds: targetPosition,
					playing
				})
			});
			if (res.ok && typeof window !== 'undefined') {
				const payload = (await res.json().catch(() => null)) as {
					broadcast?: {
						id?: string;
						playbackPositionSeconds?: number | null;
						playbackUpdatedAt?: string | null;
						playbackPlaying?: boolean;
					};
				} | null;
				if (payload?.broadcast) {
					window.dispatchEvent(
						new CustomEvent('broadcast:host-playback', { detail: payload.broadcast })
					);
				}
			}
		} catch {
			// Best effort: the next poll will reconcile the listener side.
		}
	}

	$effect(() => {
		const playing = audioStore.isPlaying;
		if (!isBroadcastHost) {
			hostWasPlaying = null;
			return;
		}
		if (hostWasPlaying === null) {
			hostWasPlaying = playing;
			return;
		}
		if (hostWasPlaying !== playing) {
			hostWasPlaying = playing;
			void postHostPlayback(
				playing,
				untrack(() => audioStore.currentTime)
			);
		}
	});

	$effect(() => {
		if (typeof window === 'undefined') return;
		const flushPendingSeek = () => {
			if (hostSeekTimer) {
				clearTimeout(hostSeekTimer);
				hostSeekTimer = null;
			}
			if (pendingHostSeek === null || !isBroadcastHost) return;
			const target = pendingHostSeek;
			pendingHostSeek = null;
			void postHostPlayback(audioStore.isPlaying, target);
		};
		const onSeek = (event: Event) => {
			if (!isBroadcastHost) return;
			const time = (event as CustomEvent<{ time?: number }>).detail?.time;
			if (typeof time !== 'number' || !Number.isFinite(time)) return;
			pendingHostSeek = time;
			if (hostSeekTimer) clearTimeout(hostSeekTimer);
			hostSeekTimer = setTimeout(flushPendingSeek, 120);
		};
		window.addEventListener('audio:user-seek', onSeek);
		window.addEventListener('pagehide', flushPendingSeek);
		return () => {
			window.removeEventListener('audio:user-seek', onSeek);
			window.removeEventListener('pagehide', flushPendingSeek);
			if (hostSeekTimer) {
				clearTimeout(hostSeekTimer);
				hostSeekTimer = null;
			}
		};
	});
	const playbackSource = $derived(playbackSourceOf(isLiveBroadcast, isBroadcast));
	const hideChapterNavButtons = $derived(Boolean(page.data.hideChapterNavButtons));
	const isBroadcastPage = $derived(isBroadcastPath(page.url.pathname));
	const showSourceBadge = $derived(playbackSource !== 'regular' || isBroadcastPage);
	const canSubmitTimecodes = $derived(Boolean(page.data.canSubmitTimecodes));

	const scheduledArtworks = $derived(
		buildScheduledArtworks(
			Array.isArray(audioStore.currentTrack?.illustrations)
				? audioStore.currentTrack.illustrations
				: fetchedArtworks
		)
	);
	const activeArtwork = $derived(
		pickActiveArtwork(
			scheduledArtworks,
			audioStore.currentTime,
			audioStore.currentTrack?.artwork ?? audioStore.currentTrack?.images?.[0]
		)
	);
	const currentChapterId = $derived(String(audioStore.currentTrack?.id ?? ''));
	const currentVersionId = $derived(
		typeof audioStore.currentTrack?.versionId === 'string'
			? audioStore.currentTrack.versionId
			: 'default'
	);
	const currentMomentsKey = $derived(
		currentChapterId ? currentChapterId + '|' + currentVersionId : ''
	);

	// Depend only on chapter/version identity (not the whole currentTrack object),
	// so broadcast updateTrackMetadata() calls never abort the in-flight fetch,
	// and always clear previous chapter moments immediately on track switch.
	$effect(() => {
		const chapterId = currentChapterId;
		const versionId = currentVersionId;
		const requestKey = currentMomentsKey;
		fetchedArtworks = [];
		fetchedMoments = [];
		fetchedMomentsKey = '';
		if (!chapterId) return;
		if (typeof navigator !== 'undefined' && (!navigator.onLine || forceOffline.enabled)) {
			return;
		}
		const controller = new AbortController();
		fetch(
			'/api/chapters/' +
				encodeURIComponent(chapterId) +
				'/illustrations?versionId=' +
				encodeURIComponent(versionId),
			{
				signal: controller.signal,
				cache: 'no-store'
			}
		)
			.then((response) => (response.ok ? response.json() : null))
			.then((payload) => {
				if (controller.signal.aborted) return;
				const hasTrackIllustrations = Array.isArray(
					untrack(() => audioStore.currentTrack?.illustrations)
				);
				if (!hasTrackIllustrations && Array.isArray(payload?.illustrations)) {
					fetchedArtworks = payload.illustrations;
				}
				if (Array.isArray(payload?.moments)) {
					fetchedMoments = payload.moments;
					fetchedMomentsKey = requestKey;
				}
			})
			.catch(() => {});
		return () => controller.abort();
	});

	const localMomentsQuery = useDexie(
		() => {
			const chapterId = audioStore.currentTrack?.id;
			if (chapterId === undefined || chapterId === null) return Promise.resolve([]);
			return db.chapterMoments.where('chapterId').equals(String(chapterId)).toArray();
		},
		() => [],
		() => [
			String(audioStore.currentTrack?.id ?? ''),
			audioStore.currentTrack?.versionId ?? 'default'
		]
	);

	const activeProgressQuery = useDexie(
		() => {
			const track = audioStore.currentTrack;
			if (!track?.id) return Promise.resolve(undefined);
			if (track.broadcastId) {
				if (track.broadcastLive) return Promise.resolve(undefined);
				return db.progress.get(broadcastProgressKey(String(track.broadcastId)));
			}
			const versionId = typeof track.versionId === 'string' ? track.versionId : 'default';
			return db.progress.get(audioVersionKey(String(track.id), versionId));
		},
		() => undefined,
		() => [
			String(audioStore.currentTrack?.broadcastId ?? ''),
			String(audioStore.currentTrack?.id ?? ''),
			audioStore.currentTrack?.versionId ?? 'default',
			Math.floor(audioStore.currentTime / 15)
		]
	);

	const broadcastMomentItems = $derived(toBroadcastMoments(broadcastProgramMoments));
	const activeChapterMoments = $derived.by<GlobalPlayerMoment[]>(() =>
		pickActiveChapterMoments({
			isBroadcast,
			broadcastMoments: broadcastMomentItems,
			chapterId: currentChapterId,
			versionId: currentVersionId,
			currentMomentsKey,
			fetchedMoments,
			fetchedMomentsKey,
			localMoments: localMomentsQuery.data
		})
	);
	const hasMomentPanelContent = $derived(activeChapterMoments.length > 0 || isCommunityBroadcast);
	const momentsPanelTitle = $derived(isBroadcast ? 'Моменты эфира' : 'Моменты главы');

	const replayTrackMeta = $derived(readBroadcastReplayTrackMeta(audioStore.currentTrack));
	const isChapterCompletedForMoments = $derived(
		replayTrackMeta ? false : Boolean(activeProgressQuery.data?.isCompleted)
	);
	const reachedMomentSeconds = $derived(
		resolveReachedMomentSeconds({
			isBroadcast,
			programTime,
			hasReplayMeta: Boolean(replayTrackMeta),
			currentTime: audioStore.currentTime,
			progressSeconds: activeProgressQuery.data?.progressSeconds
		})
	);

	const currentChapterMoment = $derived(
		findCurrentChapterMoment(
			activeChapterMoments,
			isBroadcast ? programTime : audioStore.currentTime,
			isBroadcast
		)
	);

	$effect(() => {
		const track = audioStore.currentTrack;
		const key =
			(track?.broadcastId ?? '') + '|' + (track?.id ?? '') + '|' + (track?.versionId ?? 'default');
		if (key === lastMomentsTrackKey) return;
		lastMomentsTrackKey = key;
		isMomentsPanelOpen = false;
		showSpoilerMoments =
			track?.broadcastId && typeof track.broadcastSpoilersHidden === 'boolean'
				? !track.broadcastSpoilersHidden
				: false;
	});

	$effect(() => {
		const track = audioStore.currentTrack;
		if (!track?.broadcastId || typeof track.broadcastSpoilersHidden !== 'boolean') return;
		const nextShowAll = !track.broadcastSpoilersHidden;
		if (untrack(() => showSpoilerMoments) !== nextShowAll) {
			showSpoilerMoments = nextShowAll;
		}
	});

	function toggleSpoilerMoments() {
		const nextShowAll = !showSpoilerMoments;
		showSpoilerMoments = nextShowAll;
		if (audioStore.currentTrack?.broadcastId) {
			audioStore.updateTrackMetadata({ broadcastSpoilersHidden: !nextShowAll });
		}
	}

	function isMomentLocked(moment: GlobalPlayerMoment): boolean {
		return isGlobalPlayerMomentLocked(moment, {
			isBroadcast,
			reachedSeconds: reachedMomentSeconds,
			showAllSpoilers: showSpoilerMoments,
			isChapterCompleted: isChapterCompletedForMoments
		});
	}

	function momentDisplaySeconds(moment: GlobalPlayerMoment): number {
		return getMomentDisplaySeconds(moment, isBroadcast);
	}

	function seekToMoment(moment: GlobalPlayerMoment) {
		if (isBroadcast && moment.programTimeSeconds !== undefined) {
			handleProgramBarSeek(moment.programTimeSeconds);
			if (!isLiveBroadcast && !audioStore.isPlaying) audioStore.play();
			return;
		}
		audioStore.seek(moment.timestampSeconds);
		if (!audioStore.isPlaying) audioStore.play();
	}

	const playerBookmarksQuery = useDexie(
		() => {
			const chapterId = audioStore.currentTrack?.id;
			if (chapterId === undefined || chapterId === null) return Promise.resolve([]);
			return db.bookmarks.where('chapterId').equals(String(chapterId)).toArray();
		},
		() => [],
		() => [
			String(audioStore.currentTrack?.id ?? ''),
			audioStore.currentTrack?.versionId ?? 'default'
		]
	);
	const bookmarkMarkers = $derived(
		buildBookmarkMarkers({
			duration: audioStore.duration,
			track: audioStore.currentTrack,
			isBroadcast,
			isBroadcastHost,
			localBookmarks: playerBookmarksQuery.data
		})
	);

	const combinedSeekMarkers = $derived(
		buildCombinedSeekMarkers({
			duration: audioStore.duration,
			bookmarkMarkers,
			moments: activeChapterMoments,
			isMomentLocked
		})
	);

	function openBookmarkModal() {
		const track = audioStore.currentTrack;
		if (!track) return;
		bookmarkTarget = {
			title: track.title ?? strings.player.chapterFallback,
			subtitle: track.album ?? strings.player.volumeFallback,
			audioUrl: track.url ?? null,
			durationSeconds: audioStore.duration || Number(track.duration ?? 0) || 300,
			initialStart: Math.floor(audioStore.currentTime),
			initialEnd: null,
			initialNote: ''
		};
		isBookmarkSaved = false;
		isBookmarkModalOpen = true;
	}

	async function handleSaveBookmark(payload: BookmarkSavePayload) {
		if (!audioStore.currentTrack) return;
		isSavingBookmark = true;
		try {
			await bookmarkService.addBookmark({
				chapterId: String(audioStore.currentTrack.id),
				versionId:
					typeof audioStore.currentTrack.versionId === 'string'
						? audioStore.currentTrack.versionId
						: 'default',
				timestampSeconds: payload.timestampSeconds,
				endTimestampSeconds: payload.endTimestampSeconds,
				note: payload.note,
				...(typeof audioStore.currentTrack.broadcastId === 'string'
					? {
							broadcastId: audioStore.currentTrack.broadcastId,
							broadcastItemId:
								typeof audioStore.currentTrack.broadcastItemId === 'string'
									? audioStore.currentTrack.broadcastItemId
									: null,
							broadcastTitle:
								typeof audioStore.currentTrack.broadcastTitle === 'string'
									? audioStore.currentTrack.broadcastTitle
									: undefined,
							broadcastBookTitle:
								typeof audioStore.currentTrack.broadcastBookTitle === 'string'
									? audioStore.currentTrack.broadcastBookTitle
									: undefined,
							broadcastVolumeTitle:
								typeof audioStore.currentTrack.broadcastVolumeTitle === 'string'
									? audioStore.currentTrack.broadcastVolumeTitle
									: undefined,
							broadcastCoverUrl:
								typeof audioStore.currentTrack.broadcastCoverUrl === 'string'
									? audioStore.currentTrack.broadcastCoverUrl
									: undefined,
							broadcastHref:
								typeof audioStore.currentTrack.broadcastHref === 'string'
									? audioStore.currentTrack.broadcastHref
									: undefined
						}
					: {})
			});
			isBookmarkSaved = true;
			setTimeout(() => {
				isBookmarkModalOpen = false;
				isBookmarkSaved = false;
			}, 600);
		} finally {
			isSavingBookmark = false;
		}
	}

	onNavigate(() => {
		isDrawerOpen = false;
	});

	const broadcastHref = $derived.by(() => {
		const id = audioStore.currentTrack?.broadcastId;
		return typeof id === 'string' && id ? resolve('/broadcasts/[id]', { id }) : undefined;
	});

	const volumeHref = $derived.by(() => {
		if (broadcastHref) return broadcastHref;
		const t = audioStore.currentTrack;
		if (!t?.bookId || !t?.volumeId) return undefined;
		const targetPath = resolve(`/books/${t.bookId}/${t.volumeId}`);

		if (targetPath === page.url.pathname) return undefined;

		return targetPath;
	});

	const view: GlobalPlayerView = $derived({
		track: audioStore.currentTrack,
		isLiveBroadcast,
		isBroadcast,
		isBroadcastHost,
		hideChapterNavButtons,
		playbackSource,
		showSourceBadge,
		activeArtwork,
		volumeHref,
		hasProgramBar,
		programBar,
		programTime,
		programDuration,
		programMarkers,
		showChapterTime,
		moments: activeChapterMoments,
		momentsPanelTitle,
		hasMomentPanelContent,
		currentChapterMoment,
		showSpoilerMoments,
		bookmarkMarkers,
		combinedSeekMarkers,
		mostReplayed: mostReplayedBuckets,
		progress: audioStore.progress,
		playbackRate: audioStore.playbackRate,
		undoSeekAvailable: audioStore.undoSeekAvailable,
		lastSeekFrom: audioStore.lastSeekFrom,
		canSubmitTimecodes,
		canSeekMoments: !isLiveBroadcast || isBroadcastHost,
		isMomentsPanelOpen,
		isSpeedMenuOpen,
		isMomentLocked,
		momentDisplaySeconds
	});

	const actions: GlobalPlayerActions = {
		openBookmark: openBookmarkModal,
		openTimecode: () => (isSubmitMomentModalOpen = true),
		toggleTime: toggleTimeDisplay,
		toggleSpoilers: toggleSpoilerMoments,
		seekMoment: seekToMoment,
		seekProgram: handleProgramBarSeek,
		previewProgram: handleProgramBarPreview,
		undoSeek: () => audioStore.undoSeek(),
		dismissUndoSeek: () => audioStore.dismissUndoSeek(),
		setPlaybackRate: (rate) => audioStore.setPlaybackRate(rate),
		setMomentsPanelOpen: (open) => (isMomentsPanelOpen = open),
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

		{#if !isDrawerOpen && isMomentsPanelOpen && hasMomentPanelContent}
			<div
				class="fixed right-3 z-95 hidden w-[min(92vw,360px)] rounded-xl border border-border bg-background/95 p-3 shadow-xl backdrop-blur transition-[bottom] duration-200 md:block {audioStore.undoSeekAvailable &&
				audioStore.lastSeekFrom !== null
					? 'bottom-[calc(8.5rem+env(safe-area-inset-bottom))]'
					: 'bottom-[calc(5.5rem+env(safe-area-inset-bottom))]'}"
				role="region"
				aria-label={momentsPanelTitle}
			>
				<GlobalPlayerMomentsPanel
					title={momentsPanelTitle}
					moments={activeChapterMoments}
					currentMoment={currentChapterMoment}
					{isBroadcast}
					showSpoilers={showSpoilerMoments}
					canSeek={!isLiveBroadcast || isBroadcastHost}
					listClass="max-h-60"
					{isMomentLocked}
					{momentDisplaySeconds}
					onSeek={seekToMoment}
					onToggleSpoilers={toggleSpoilerMoments}
					onClose={() => (isMomentsPanelOpen = false)}
				/>
			</div>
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
<BookmarkEditorModal
	bind:open={isBookmarkModalOpen}
	mode="create"
	target={bookmarkTarget}
	saving={isSavingBookmark}
	saved={isBookmarkSaved}
	onSave={handleSaveBookmark}
	onClose={() => {
		bookmarkTarget = null;
	}}
/>

{#if canSubmitTimecodes && audioStore.currentTrack}
	<MomentSubmissionModal
		bind:open={isSubmitMomentModalOpen}
		chapterId={String(audioStore.currentTrack.id ?? '')}
		volumeId={typeof audioStore.currentTrack.volumeId === 'string'
			? audioStore.currentTrack.volumeId
			: ''}
		versionId={typeof audioStore.currentTrack.versionId === 'string'
			? audioStore.currentTrack.versionId
			: 'default'}
		initialSeconds={audioStore.currentTime}
	/>
{/if}
