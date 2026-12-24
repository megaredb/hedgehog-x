import { htmlAudio } from '$lib/entities/audio';
import {
	broadcastReplayProgramTimeFromAudio,
	readBroadcastReplayTrackMeta
} from '$lib/entities/broadcast';
import { audioStore } from '$lib/features/audio-player';
import { db } from '$lib/features/offline-db';
import {
	broadcastProgressSync,
	historyService,
	listeningTracker,
	progressSync
} from '$lib/features/services';
import { shouldPrepareNextForAutoAdvance } from '../parts';
import {
	PROGRESS_SAVE_INTERVAL,
	buildHistoryOnTimeUpdate,
	buildProgressOnTimeUpdate
} from '../parts';
import { updateMediaSessionPosition } from '../parts';
import type { AudioProviderRuntime } from './provider-runtime';

const THROTTLE_INTERVAL = 100;
const MIN_UPDATE_THRESHOLD = 0.5;

export interface TimeUpdateDeps {
	prepareNext: () => void;
}

/**
 * `timeupdate` handling extracted from the provider root: playhead sync, clip
 * and replay-boundary stops, and the throttled persistence fan-out (Dexie
 * progress, sync queue, history, broadcast progress, listening tracker,
 * MediaSession position, next-track warm-up).
 */
export function createTimeUpdateHandler(runtime: AudioProviderRuntime, deps: TimeUpdateDeps) {
	function forceTimeUpdate() {
		const audio = htmlAudio.getAudioElement();
		if (!audio) return;
		audioStore.syncTime(
			audio.currentTime,
			audio.duration > 0 ? audio.duration : audioStore.duration
		);
		runtime.lastUpdateTime = Date.now();
	}

	function throttledTimeUpdate() {
		const now = Date.now();
		if (now - runtime.lastUpdateTime < THROTTLE_INTERVAL) return;
		runtime.lastUpdateTime = now;
		const audio = htmlAudio.getAudioElement();
		if (!audio) return;
		const replayMeta = readBroadcastReplayTrackMeta(audioStore.currentTrack);
		if (audioStore.clipEnd !== null && audio.currentTime >= audioStore.clipEnd) {
			const end = audioStore.clipEnd;
			const start = audioStore.clipStart;
			audioStore.clearClipRange();
			audioStore.pause();
			audioStore.seek(start ?? end ?? 0, false);
			return;
		}
		if (
			replayMeta &&
			!audioStore.replayGap &&
			audioStore.isPlaying &&
			audio.currentTime >= replayMeta.audioEndSeconds - 0.05
		) {
			// A replay segment can end well before the chapter file does. Stop the
			// element at its audioEndSeconds and run the same end-of-segment path.
			runtime.replayBoundaryPauseGuard = true;
			audioStore.isBuffering = false;
			if (audio.currentTime > replayMeta.audioEndSeconds) {
				audio.currentTime = replayMeta.audioEndSeconds;
			}
			audioStore.syncTime(
				replayMeta.audioEndSeconds,
				audio.duration > 0 ? audio.duration : audioStore.duration
			);
			audio.pause();
			runtime.replayBoundaryHandler?.();
			return;
		}
		if (Math.abs(audioStore.currentTime - audio.currentTime) > MIN_UPDATE_THRESHOLD) {
			audioStore.syncTime(
				audio.currentTime,
				audio.duration > 0 ? audio.duration : audioStore.duration
			);
		}
		// Save progress to Dexie every PROGRESS_SAVE_INTERVAL ms
		const progressTrack = audioStore.currentTrack;
		if (
			progressTrack?.id &&
			progressTrack.clipPreview !== true &&
			!progressTrack.broadcastLive &&
			!audioStore.isSeeking &&
			audio.currentTime > 0 &&
			now - runtime.lastProgressSaveTime >= PROGRESS_SAVE_INTERVAL
		) {
			runtime.lastProgressSaveTime = now;
			const chapterId = String(progressTrack.id);
			const progressSeconds = replayMeta
				? Math.floor(broadcastReplayProgramTimeFromAudio(replayMeta, audio.currentTime))
				: Math.floor(audio.currentTime);
			const versionId =
				typeof progressTrack.versionId === 'string' ? progressTrack.versionId : 'default';
			db.progress
				.put(
					buildProgressOnTimeUpdate({
						track: progressTrack,
						chapterId,
						versionId,
						progressSeconds,
						now,
						replayMeta
					})
				)
				.catch(() => {});
			if (typeof progressTrack.broadcastId !== 'string') {
				progressSync.recordProgress(chapterId, progressSeconds, false, versionId);
			}
			void historyService.recordPlayback(
				buildHistoryOnTimeUpdate({
					track: progressTrack,
					chapterId,
					versionId,
					progressSeconds,
					now,
					replayMeta
				})
			);
		}

		// Persist broadcast position for resume on another device (live and replay).
		const broadcastTrack = audioStore.currentTrack;
		if (
			broadcastTrack?.broadcastId &&
			!audioStore.isSeeking &&
			now - runtime.lastBroadcastProgressTime >= PROGRESS_SAVE_INTERVAL
		) {
			runtime.lastBroadcastProgressTime = now;
			const replayBroadcastMeta = readBroadcastReplayTrackMeta(broadcastTrack);
			const broadcastProgressSeconds = replayBroadcastMeta
				? Math.floor(broadcastReplayProgramTimeFromAudio(replayBroadcastMeta, audio.currentTime))
				: audio.currentTime;
			broadcastProgressSync.record(
				String(broadcastTrack.broadcastId),
				broadcastTrack.broadcastLive ? 'live' : 'replay',
				broadcastProgressSeconds,
				false,
				broadcastTrack.title
			);
		}

		// Track listening duration during active playback
		if (
			audioStore.currentTrack?.id &&
			audioStore.isPlaying &&
			!audioStore.isSeeking &&
			!audio.paused
		) {
			const track = audioStore.currentTrack;
			const chapterDuration = audio.duration > 0 ? audio.duration : audioStore.duration;
			const trackIsBroadcast =
				Boolean(track.broadcastId) ||
				Boolean(track.broadcastLive) ||
				htmlAudio.isLive(chapterDuration);
			listeningTracker.tick(
				String(track.id),
				typeof track.bookId === 'string' ? track.bookId : undefined,
				typeof track.volumeId === 'string' ? track.volumeId : undefined,
				typeof track.versionId === 'string' ? track.versionId : 'default',
				trackIsBroadcast ? undefined : audio.currentTime,
				trackIsBroadcast ? undefined : chapterDuration
			);
			if (now - runtime.lastMediaSessionUpdate >= 2000) {
				runtime.lastMediaSessionUpdate = now;
				const dur = audio.duration > 0 ? audio.duration : audioStore.duration;
				updateMediaSessionPosition(
					audio.currentTime,
					dur,
					Boolean(track.broadcastLive) || htmlAudio.isLive(dur),
					audioStore.playbackRate
				);
			}
			if (
				shouldPrepareNextForAutoAdvance({
					autoAdvance: audioStore.autoAdvance,
					broadcastLive: Boolean(track.broadcastLive),
					currentTime: audio.currentTime,
					duration: audio.duration
				})
			) {
				deps.prepareNext();
			}
		}
	}

	return { forceTimeUpdate, throttledTimeUpdate };
}
