import type { Track } from '$lib/entities/audio';
import { normalizeBroadcastPlaybackRate } from '$lib/entities/broadcast';
import type { BroadcastReplayTrackMeta } from '$lib/entities/broadcast';
import type { BroadcastReplayGapState } from '$lib/features/audio-player';

export const REPLAY_GAP_TICK_MS = 100;
export const REPLAY_GAP_EPSILON_SECONDS = 0.001;

/**
 * Takes the head of the replay queue and attaches the rest to it as
 * `broadcastReplayQueue`, so the next `ended` event continues the chain.
 */
export function nextReplayQueueTrack(rawQueue: unknown): Track | null {
	const replayQueue: Track[] = Array.isArray(rawQueue) ? (rawQueue as Track[]) : [];
	const nextReplayTrack = replayQueue[0];
	if (!nextReplayTrack) return null;
	const remaining = replayQueue.slice(1);
	return remaining.length > 0
		? { ...nextReplayTrack, broadcastReplayQueue: remaining }
		: nextReplayTrack;
}

export function replayGapSeconds(
	endedMeta: BroadcastReplayTrackMeta,
	nextMeta: BroadcastReplayTrackMeta | null
): number {
	if (!nextMeta) return 0;
	return Math.max(0, nextMeta.programStartSeconds - endedMeta.programEndSeconds);
}

export function shouldWaitReplayGap(gapSeconds: number, skipReplayPauses: boolean): boolean {
	return gapSeconds > REPLAY_GAP_EPSILON_SECONDS && !skipReplayPauses;
}

export function createReplayGapState(
	endedTrack: Track,
	endedMeta: BroadcastReplayTrackMeta,
	gapSeconds: number
): BroadcastReplayGapState {
	return {
		broadcastId: String(endedTrack.broadcastId),
		programStartSeconds: endedMeta.programEndSeconds,
		programEndSeconds: endedMeta.programEndSeconds + gapSeconds,
		remainingSeconds: gapSeconds
	};
}

/** Remaining pause time after one tick; never below zero. */
export function replayGapRemaining(
	remainingSeconds: number,
	lastTickAt: number,
	now: number
): number {
	return Math.max(0, remainingSeconds - (now - lastTickAt) / 1000);
}

export function nextReplayProgramSeconds(
	nextMeta: BroadcastReplayTrackMeta | null,
	endedMeta: BroadcastReplayTrackMeta
): number {
	return nextMeta?.programStartSeconds ?? endedMeta.programEndSeconds;
}

export function nextReplayPlaybackRate(
	nextMeta: BroadcastReplayTrackMeta | null,
	endedMeta: BroadcastReplayTrackMeta
): number {
	return normalizeBroadcastPlaybackRate(nextMeta?.playbackRate ?? endedMeta.playbackRate);
}

export function replayCompletedProgramSeconds(meta: BroadcastReplayTrackMeta): number {
	return Math.max(0, meta.programDurationSeconds);
}

export function replaySegmentEndedDetail(
	broadcastId: string,
	completed: boolean,
	programTimeSeconds: number
) {
	return { broadcastId, completed, programTimeSeconds };
}

export function dispatchReplaySegmentEnded(
	broadcastId: string,
	completed: boolean,
	programTimeSeconds: number
): void {
	if (typeof window === 'undefined') return;
	window.dispatchEvent(
		new CustomEvent('broadcast:replay-segment-ended', {
			detail: replaySegmentEndedDetail(broadcastId, completed, programTimeSeconds)
		})
	);
}
