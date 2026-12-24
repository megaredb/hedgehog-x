import type { RepeatMode, Track } from '$lib/entities/audio';

export const AUTO_ADVANCE_PRELOAD_LEAD_SECONDS = 25;
export const AUTO_ADVANCE_SHORT_TRACK_SECONDS = 30;

export interface PreparedNextTrack {
	forTrackKey: string;
	queueIndex: number;
	track: Track;
	resolvedUrl: string;
	createdBlobUrl: string | null;
	isLocal: boolean;
}

export function matchesPreparedNext(
	prepared: Pick<PreparedNextTrack, 'forTrackKey' | 'queueIndex'> | null,
	currentKey: string | null,
	nextIndex: number
): boolean {
	return !!prepared && prepared.forTrackKey === currentKey && prepared.queueIndex === nextIndex;
}

export function trackRemainingSeconds(currentTime: number, duration: number): number {
	return Number.isFinite(duration) && duration > 0 ? duration - currentTime : Infinity;
}

/** The provider starts warming the next track at <=25 s left (or a short track). */
export function shouldPrepareNextForAutoAdvance(args: {
	autoAdvance: boolean;
	broadcastLive: boolean;
	currentTime: number;
	duration: number;
}): boolean {
	if (!args.autoAdvance || args.broadcastLive) return false;
	const remaining = trackRemainingSeconds(args.currentTime, args.duration);
	return (
		remaining <= AUTO_ADVANCE_PRELOAD_LEAD_SECONDS ||
		(Number.isFinite(args.duration) &&
			args.duration > 0 &&
			args.duration <= AUTO_ADVANCE_SHORT_TRACK_SECONDS)
	);
}

export function shouldRestartForRepeat(args: {
	repeatMode: RepeatMode;
	autoAdvance: boolean;
	nextIndex: number;
	currentQueueIndex: number;
}): boolean {
	return (
		args.repeatMode === 'one' ||
		(args.autoAdvance && args.nextIndex === args.currentQueueIndex && args.nextIndex !== -1)
	);
}

export function shouldAutoAdvance(autoAdvance: boolean, nextIndex: number): boolean {
	return autoAdvance && nextIndex !== -1;
}
