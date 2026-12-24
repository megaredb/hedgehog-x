import type { Track } from '$lib/entities/audio';
import {
	readBroadcastReplayTrackMeta,
	type BroadcastReplayTrackMeta
} from '$lib/entities/broadcast';
import { audioStore } from '$lib/features/audio-player';
import { broadcastProgressSync } from '$lib/features/services';
import {
	REPLAY_GAP_TICK_MS,
	createReplayGapState,
	dispatchReplaySegmentEnded,
	nextReplayPlaybackRate,
	nextReplayProgramSeconds,
	replayGapRemaining
} from '../parts';

/**
 * Replay queue continuation and wall-clock pause-gap runner. The timer only
 * ticks while the gap is active; the effect below drops it when the store
 * clears the gap.
 */
export function createReplayGapController() {
	let replayGapTimer: ReturnType<typeof setTimeout> | null = null;
	let replayGapNextTrack: Track | null = null;
	let replayGapLastTick = 0;

	function continueReplayTrack(
		endedReplayTrack: Track,
		endedReplayMeta: BroadcastReplayTrackMeta,
		nextReplayTrack: Track
	): void {
		const nextMeta = readBroadcastReplayTrackMeta(nextReplayTrack);
		audioStore.playbackRate = nextReplayPlaybackRate(nextMeta, endedReplayMeta);
		audioStore.setQueueAndPlay([nextReplayTrack], 0);
		const nextProgramSeconds = nextReplayProgramSeconds(nextMeta, endedReplayMeta);
		broadcastProgressSync.record(
			String(endedReplayTrack.broadcastId),
			'replay',
			Math.floor(nextProgramSeconds),
			false,
			endedReplayTrack.title
		);
		dispatchReplaySegmentEnded(String(endedReplayTrack.broadcastId), false, nextProgramSeconds);
	}

	function scheduleReplayGapTick(): void {
		if (replayGapTimer) clearTimeout(replayGapTimer);
		const tick = () => {
			const gap = audioStore.replayGap;
			const next = replayGapNextTrack;
			if (!gap || !next) {
				replayGapTimer = null;
				return;
			}
			const now = Date.now();
			if (audioStore.isPlaying) {
				const remaining = replayGapRemaining(gap.remainingSeconds, replayGapLastTick, now);
				audioStore.setReplayGapRemaining(remaining);
				if (remaining <= 0) {
					replayGapTimer = null;
					replayGapNextTrack = null;
					audioStore.clearReplayGap();
					const endedReplayTrack = audioStore.currentTrack;
					const endedReplayMeta = endedReplayTrack
						? readBroadcastReplayTrackMeta(endedReplayTrack)
						: null;
					audioStore.isPlaying = false;
					if (endedReplayTrack && endedReplayMeta) {
						// setQueueAndPlay treats isPlaying=true as "already playing" and only
						// seeks a same-chapter segment without starting the paused audio.
						continueReplayTrack(endedReplayTrack, endedReplayMeta, next);
					}
					return;
				}
			}
			replayGapLastTick = now;
			replayGapTimer = setTimeout(tick, REPLAY_GAP_TICK_MS);
		};
		replayGapTimer = setTimeout(tick, REPLAY_GAP_TICK_MS);
	}

	function beginReplayGap(
		endedReplayTrack: Track,
		endedReplayMeta: BroadcastReplayTrackMeta,
		nextReplayTrack: Track,
		gapSeconds: number
	): void {
		if (replayGapTimer) clearTimeout(replayGapTimer);
		replayGapNextTrack = nextReplayTrack;
		replayGapLastTick = Date.now();
		audioStore.beginReplayGap(createReplayGapState(endedReplayTrack, endedReplayMeta, gapSeconds));
		scheduleReplayGapTick();
	}

	/** Controller found a seek target inside a pause and prepared a paused previous-segment track. */
	function onReplayGapStart(event: Event) {
		const detail = (event as CustomEvent<{ broadcastId?: string; nextTrack?: Track }>).detail;
		const track = audioStore.currentTrack;
		const gap = audioStore.replayGap;
		if (!detail?.broadcastId || !track || !gap) return;
		if (String(track.broadcastId ?? '') !== detail.broadcastId) return;
		if (gap.broadcastId !== detail.broadcastId) return;
		const nextReplayTrack = detail.nextTrack;
		if (!nextReplayTrack) return;
		replayGapNextTrack = nextReplayTrack;
		replayGapLastTick = Date.now();
		scheduleReplayGapTick();
	}

	$effect(() => {
		if (!audioStore.replayGap && replayGapTimer) {
			clearTimeout(replayGapTimer);
			replayGapTimer = null;
			replayGapNextTrack = null;
		}
	});

	function attachWindowListeners(): () => void {
		window.addEventListener('broadcast:replay-gap-start', onReplayGapStart);
		return () => window.removeEventListener('broadcast:replay-gap-start', onReplayGapStart);
	}

	function dispose(): void {
		if (replayGapTimer) {
			clearTimeout(replayGapTimer);
			replayGapTimer = null;
		}
		replayGapNextTrack = null;
	}

	return { continueReplayTrack, beginReplayGap, attachWindowListeners, dispose };
}
