import { htmlAudio } from '$lib/entities/audio';
import { readBroadcastReplayTrackMeta } from '$lib/entities/broadcast';
import { audioStore } from '$lib/features/audio-player';
import { db } from '$lib/features/offline-db';
import {
	broadcastProgressSync,
	historyService,
	listeningTracker,
	progressSync
} from '$lib/features/services';
import { strings } from '$lib/shared/constants';
import {
	MEDIA_SESSION_ACTIONS,
	buildCompletedHistory,
	buildCompletedProgress,
	buildReplayCompletedHistory,
	buildTrackKey,
	clearMediaSession,
	createMediaSessionActionHandlers,
	describeAudioError,
	dispatchReplaySegmentEnded,
	formatAudioErrorMessage,
	nextReplayQueueTrack,
	replayCompletedProgramSeconds,
	replayGapSeconds,
	shouldRetryAudioError,
	shouldWaitReplayGap
} from '../parts';
import type { createAutoAdvanceController } from './auto-advance.svelte';
import type { AudioProviderRuntime } from './provider-runtime';
import type { createReplayGapController } from './replay-gap.svelte';
import type { createAudioRetry } from './retry';
import type { createTimeUpdateHandler } from './time-update';
import type { registerMediaSessionEffects } from './provider-effects.svelte';

/**
 * Registers every listener the provider owns (audio element events, page
 * lifecycle, replay-gap start, manual retry), restores the persisted
 * playback position and returns the cleanup that mirrors the old `onMount`.
 */
export function registerAudioProviderHandlers(deps: {
	runtime: AudioProviderRuntime;
	media: ReturnType<typeof registerMediaSessionEffects>;
	replayGap: ReturnType<typeof createReplayGapController>;
	autoAdvance: ReturnType<typeof createAutoAdvanceController>;
	retry: ReturnType<typeof createAudioRetry>;
	timeUpdate: ReturnType<typeof createTimeUpdateHandler>;
}): (() => void) | void {
	const { runtime, media, replayGap, autoAdvance, retry, timeUpdate } = deps;

	if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
		for (const [action, handler] of createMediaSessionActionHandlers(audioStore)) {
			try {
				navigator.mediaSession.setActionHandler(action, handler);
			} catch {
				/* action unsupported */
			}
		}
	}

	htmlAudio.init();
	autoAdvance.start();

	const audio = htmlAudio.getAudioElement();
	if (!audio) return;

	const ctrl = new AbortController();
	const { signal } = ctrl;

	const handlePageHide = () => {
		// Closing/swiping away the iOS PWA must not leave a phantom Now Playing entry.
		// Do NOT pause on visibilitychange: background listening is intentional.
		runtime.pageHidden = true;
		audioStore.pause();
		clearMediaSession();
	};
	const handlePageShow = (event: PageTransitionEvent) => {
		runtime.pageHidden = false;
		if (event.persisted) media.syncMediaSessionMetadata();
	};
	window.addEventListener('pagehide', handlePageHide);
	window.addEventListener('pageshow', handlePageShow);

	// ── Event handlers ────────────────────────────────────────────────────────

	const handlePlay = () => {
		runtime.errorRetryCount = 0;
		runtime.replayBoundaryPauseGuard = false;
		htmlAudio.setPlaybackRate(audioStore.playbackRate);
		audioStore.isPlaying = true;
		audioStore.isLoading = false;
		audioStore.isBuffering = false;
		timeUpdate.forceTimeUpdate();
		requestAnimationFrame(timeUpdate.forceTimeUpdate);
		setTimeout(timeUpdate.forceTimeUpdate, 50);
	};

	const handlePause = () => {
		if (htmlAudio.getIsSwitching()) return;
		if (runtime.replayBoundaryPauseGuard) {
			runtime.replayBoundaryPauseGuard = false;
			return;
		}
		timeUpdate.forceTimeUpdate();
		audioStore.isPlaying = false;
		audioStore.isBuffering = false;
		progressSync.flushImmediately();
		listeningTracker.flush();
		void broadcastProgressSync.flush();
	};

	const handleError = async (e: Event) => {
		if (htmlAudio.getIsSwitching()) return;
		// A retry may outlive the track it started for: remember what failed so
		// a late failure never paints an error on the next track.
		const errorSeq = runtime.loadSeq;
		const errorTrackKey = buildTrackKey(audioStore.currentTrack);
		const errorInfo = audio.error
			? describeAudioError(audio.error.code)
			: e instanceof ErrorEvent
				? describeAudioError(null, e.message)
				: describeAudioError(null);
		const { message, recoverable } = errorInfo;

		if (shouldRetryAudioError(recoverable, runtime.errorRetryCount)) {
			if (await retry.retryPlayback(audio)) return;
			// retryPlayback bumps loadSeq once for its own retry; any other bump
			// or a different current track means the failure is stale.
			if (runtime.loadSeq !== errorSeq + 1) return;
			if (buildTrackKey(audioStore.currentTrack) !== errorTrackKey) return;
		}

		audioStore.isPlaying = false;
		audioStore.isLoading = false;
		audioStore.isBuffering = false;
		audioStore.isError = true;
		audioStore.errorMessage = formatAudioErrorMessage(
			recoverable,
			runtime.errorRetryCount,
			message
		);
	};

	const handleEnded = async () => {
		audioStore.isPlaying = false;
		audioStore.isBuffering = false;
		listeningTracker.flush();
		const endedReplayTrack = audioStore.currentTrack;
		if (endedReplayTrack?.clipPreview === true) {
			// A shared-clip preview never completes the chapter or auto-advances.
			autoAdvance.clearPreparedNext(true);
			audioStore.clearClipRange();
			audioStore.seek(endedReplayTrack.clipStart ?? 0, false);
			return;
		}
		const endedReplayMeta = readBroadcastReplayTrackMeta(endedReplayTrack);
		if (endedReplayMeta && endedReplayTrack?.broadcastId) {
			const nextTrack = nextReplayQueueTrack(endedReplayTrack.broadcastReplayQueue);
			if (nextTrack) {
				const nextMeta = readBroadcastReplayTrackMeta(nextTrack);
				const gapSeconds = replayGapSeconds(endedReplayMeta, nextMeta);
				if (nextMeta && shouldWaitReplayGap(gapSeconds, audioStore.skipReplayPauses)) {
					replayGap.beginReplayGap(endedReplayTrack, endedReplayMeta, nextTrack, gapSeconds);
					return;
				}
				replayGap.continueReplayTrack(endedReplayTrack, endedReplayMeta, nextTrack);
				return;
			}
			const completedProgramTime = replayCompletedProgramSeconds(endedReplayMeta);
			const endedVersionId =
				typeof endedReplayTrack.versionId === 'string' ? endedReplayTrack.versionId : 'default';
			db.progress
				.put(
					buildCompletedProgress({
						track: endedReplayTrack,
						chapterId: String(endedReplayTrack.id),
						versionId: endedVersionId,
						progressSeconds: Math.floor(completedProgramTime),
						now: Date.now()
					})
				)
				.catch(() => {});
			broadcastProgressSync.record(
				String(endedReplayTrack.broadcastId),
				'replay',
				Math.floor(completedProgramTime),
				true,
				endedReplayTrack.title
			);
			void broadcastProgressSync.flush();
			dispatchReplaySegmentEnded(String(endedReplayTrack.broadcastId), true, completedProgramTime);
			void historyService
				.recordPlayback(
					buildReplayCompletedHistory({
						track: endedReplayTrack,
						versionId: endedVersionId,
						completedProgramTime,
						replayMeta: endedReplayMeta
					})
				)
				.then(() => historyService.flushHistoryQueue());
			return;
		}
		const audioDuration = audio.duration || 0;
		const isLiveStream = htmlAudio.isLive(audioDuration);

		// Mark chapter as completed in local DB, separately from replay progress.
		if (audioStore.currentTrack?.id && !isLiveStream && audioDuration > 0) {
			const track = audioStore.currentTrack;
			const chapterId = String(track.id);
			const isReplay = typeof track.broadcastId === 'string';
			const versionId = typeof track.versionId === 'string' ? track.versionId : 'default';
			if (!isReplay) {
				audioStore.lastCompletedTrackId = chapterId;
				audioStore.lastCompletedTrackAt = Date.now();
			}
			db.progress
				.put(
					buildCompletedProgress({
						track,
						chapterId,
						versionId,
						progressSeconds: Math.floor(audioDuration),
						now: Date.now()
					})
				)
				.catch(() => {});
			if (!isReplay) {
				progressSync.recordProgress(chapterId, Math.floor(audioDuration), true, versionId);
				progressSync.flushImmediately();
			}
			void historyService
				.recordPlayback(
					buildCompletedHistory({
						track,
						chapterId,
						versionId,
						durationSeconds: audioDuration
					})
				)
				.then(() => historyService.flushHistoryQueue());
		}

		if (audioStore.currentTrack && isLiveStream) {
			audioStore.isError = true;
			audioStore.errorMessage = strings.player.audioErrorLiveLost;
			return;
		}

		if (audioStore.currentTrack?.broadcastId && !audioStore.currentTrack.broadcastLive) {
			broadcastProgressSync.record(
				String(audioStore.currentTrack.broadcastId),
				'replay',
				audioDuration,
				true,
				audioStore.currentTrack.title
			);
			void broadcastProgressSync.flush();
			dispatchReplaySegmentEnded(String(audioStore.currentTrack.broadcastId), true, audioDuration);
		}

		if (audioStore.sleepTimerEndOnTrack) {
			autoAdvance.clearPreparedNext(true);
			audioStore.pause();
			audioStore.cancelSleepTimer();
			return;
		}

		await autoAdvance.continueAfterEnded(audio);
	};

	runtime.replayBoundaryHandler = () => {
		void handleEnded();
	};

	const handleLoadStart = () => {
		audioStore.isLoading = true;
		audioStore.isBuffering = false;
		audioStore.isError = false;
		audioStore.errorMessage = null;
	};

	const handleCanPlay = () => {
		audioStore.isLoading = false;
		audioStore.isBuffering = false;
		if (audio.duration > 0) audioStore.duration = audio.duration;
		audioStore.isError = false;
		audioStore.errorMessage = null;
	};

	const handleWaiting = () => {
		audioStore.isBuffering = true;
		audioStore.isLoading = false;
	};
	const handlePlaying = () => {
		audioStore.isLoading = false;
		audioStore.isBuffering = false;
		audioStore.isPlaying = true;
	};
	const handleDuration = () => {
		if (audio.duration > 0) audioStore.duration = audio.duration;
	};
	const handleVolume = () => {
		audioStore.volume = audio.volume;
		audioStore.isMuted = audio.muted;
	};
	const handleBufferUpdate = (e: Event) => {
		if (e instanceof CustomEvent && e.detail?.bufferedTime !== undefined) {
			audioStore.bufferedTime = e.detail.bufferedTime;
		}
	};

	const handleManualAudioRetry = () => {
		const track = audioStore.currentTrack;
		if (!track) return;
		runtime.errorRetryCount = 0;
		const seq = ++runtime.loadSeq;
		const isLive =
			Boolean(track.broadcastLive) || htmlAudio.isLive(audio.duration || audioStore.duration || 0);
		audioStore.setError(null);
		audioStore.isLoading = true;
		audioStore.isBuffering = false;
		void htmlAudio
			.load({
				url: track.url,
				id: track.id,
				versionId: track.versionId,
				startTime: isLive ? 0 : Math.max(0, audio.currentTime || audioStore.currentTime),
				isLiveStream: isLive
			})
			.then(() => {
				if (seq !== runtime.loadSeq) return;
				audioStore.isLoading = false;
				audioStore.play();
			})
			.catch(() => {
				if (seq !== runtime.loadSeq) return;
				audioStore.setError(strings.player.audioErrorLoad);
			});
	};

	// ── Register ──────────────────────────────────────────────────────────────
	audio.addEventListener('play', handlePlay, { signal });
	audio.addEventListener('pause', handlePause, { signal });
	audio.addEventListener('playing', handlePlaying, { signal });
	audio.addEventListener('waiting', handleWaiting, { signal });
	audio.addEventListener('loadstart', handleLoadStart, { signal });
	audio.addEventListener('canplay', handleCanPlay, { signal });
	audio.addEventListener('canplaythrough', handleCanPlay, { signal });
	audio.addEventListener('timeupdate', timeUpdate.throttledTimeUpdate, { signal });
	audio.addEventListener('durationchange', handleDuration, { signal });
	audio.addEventListener('loadedmetadata', handleDuration, { signal });
	audio.addEventListener('volumechange', handleVolume, { signal });
	audio.addEventListener('ended', handleEnded, { signal });
	audio.addEventListener('error', handleError, { signal });
	htmlAudio.addEventListener('bufferUpdate', handleBufferUpdate);
	const detachReplayGap = replayGap.attachWindowListeners();
	window.addEventListener('hedgehog:audio-retry', handleManualAudioRetry);

	// ── Restore persisted state ───────────────────────────────────────────────
	(async () => {
		if (!audioStore.currentTrack || audioStore.currentTime <= 0) return;
		const seq = ++runtime.loadSeq;
		const track = audioStore.currentTrack;
		const restoredReplayMeta = readBroadcastReplayTrackMeta(track);
		if (restoredReplayMeta) audioStore.playbackRate = restoredReplayMeta.playbackRate;
		const audioDur = audio.duration || audioStore.duration || 0;
		const isLive = htmlAudio.isLive(audioDur);
		const startTime = isLive ? 0 : audioStore.currentTime;
		runtime.prevTrackKey = buildTrackKey(track); // suppress the track-change effect on restore
		try {
			audioStore.isLoading = true;
			await htmlAudio.load({
				url: track.url,
				id: track.id,
				versionId: track.versionId,
				startTime,
				isLiveStream: isLive
			});
			if (seq !== runtime.loadSeq) return;
			htmlAudio.setVolume({ volume: audioStore.volume });
			htmlAudio.setMuted(audioStore.isMuted);
			htmlAudio.setPlaybackRate(audioStore.playbackRate);
			audioStore.isLoading = false;
			audioStore.isPlaying = false;
		} catch {
			if (seq !== runtime.loadSeq) return;
			audioStore.isError = true;
			audioStore.errorMessage = strings.player.audioErrorRestore;
			audioStore.isPlaying = false;
			audioStore.isLoading = false;
			audioStore.isBuffering = false;
		}
	})();

	return () => {
		window.removeEventListener('pagehide', handlePageHide);
		window.removeEventListener('pageshow', handlePageShow);
		detachReplayGap();
		window.removeEventListener('hedgehog:audio-retry', handleManualAudioRetry);
		runtime.loadSeq++;
		runtime.replayBoundaryHandler = null;
		ctrl.abort();
		clearMediaSession();
		if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
			for (const action of MEDIA_SESSION_ACTIONS) {
				try {
					navigator.mediaSession.setActionHandler(action, null);
				} catch {
					/* action unsupported */
				}
			}
		}
		replayGap.dispose();
		autoAdvance.dispose();
		htmlAudio.removeEventListener('bufferUpdate', handleBufferUpdate);
		listeningTracker.flush();
		void historyService.flushHistoryQueue();
	};
}
