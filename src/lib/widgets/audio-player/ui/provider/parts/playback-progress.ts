import type { Track } from '$lib/entities/audio';
import { audioVersionKey, broadcastProgressKey } from '$lib/entities/audio';
import type { BroadcastReplayTrackMeta } from '$lib/entities/broadcast';
import type { OfflineProgress } from '$lib/features/offline-db';
import type { RecordHistoryParams } from '$lib/features/services';

export const PROGRESS_SAVE_INTERVAL = 5000;

export type PlaybackProgressRecord = OfflineProgress & {
	broadcastItemId?: string;
	broadcastItemTitle?: string;
};

export interface TimeUpdateProgressArgs {
	track: Track;
	chapterId: string;
	versionId: string;
	progressSeconds: number;
	now: number;
	replayMeta: BroadcastReplayTrackMeta | null;
}

function isReplayTrack(track: Track): boolean {
	return typeof track.broadcastId === 'string';
}

function progressKeyFor(track: Track, chapterId: string, versionId: string): string {
	return isReplayTrack(track)
		? broadcastProgressKey(track.broadcastId as string)
		: audioVersionKey(chapterId, versionId);
}

/** Broadcast metadata shared by the throttled progress row and its history entry. */
function broadcastProgressFields(track: Track, replayMeta: BroadcastReplayTrackMeta | null) {
	return {
		broadcastId: String(track.broadcastId),
		broadcastLive: Boolean(track.broadcastLive),
		broadcastTitle: typeof track.broadcastTitle === 'string' ? track.broadcastTitle : undefined,
		broadcastBookTitle:
			typeof track.broadcastBookTitle === 'string' ? track.broadcastBookTitle : undefined,
		broadcastVolumeTitle:
			typeof track.broadcastVolumeTitle === 'string' ? track.broadcastVolumeTitle : undefined,
		broadcastCoverUrl:
			typeof track.broadcastCoverUrl === 'string' ? track.broadcastCoverUrl : undefined,
		broadcastHref: typeof track.broadcastHref === 'string' ? track.broadcastHref : undefined,
		broadcastDurationSeconds:
			replayMeta?.programDurationSeconds ??
			(typeof track.duration === 'number' ? track.duration : undefined),
		broadcastItemId: typeof track.broadcastItemId === 'string' ? track.broadcastItemId : undefined,
		broadcastItemTitle: typeof track.album === 'string' ? track.album : undefined
	};
}

/** The row `throttledTimeUpdate` writes every PROGRESS_SAVE_INTERVAL ms. */
export function buildProgressOnTimeUpdate(args: TimeUpdateProgressArgs): PlaybackProgressRecord {
	const { track, chapterId, versionId, progressSeconds, now, replayMeta } = args;
	return {
		chapterId: progressKeyFor(track, chapterId, versionId),
		baseChapterId: chapterId,
		versionId,
		progressSeconds,
		isCompleted: false,
		updatedAt: now,
		...(isReplayTrack(track) ? broadcastProgressFields(track, replayMeta) : {})
	};
}

/** The completed row written by both the replay and the chapter `ended` paths. */
export function buildCompletedProgress(args: {
	track: Track;
	chapterId: string;
	versionId: string;
	progressSeconds: number;
	now: number;
}): PlaybackProgressRecord {
	const { track, chapterId, versionId, progressSeconds, now } = args;
	return {
		chapterId: progressKeyFor(track, chapterId, versionId),
		baseChapterId: chapterId,
		versionId,
		progressSeconds,
		isCompleted: true,
		updatedAt: now,
		...(isReplayTrack(track)
			? {
					broadcastId: String(track.broadcastId),
					broadcastLive: false,
					broadcastHref: typeof track.broadcastHref === 'string' ? track.broadcastHref : undefined,
					broadcastTitle:
						typeof track.broadcastTitle === 'string' ? track.broadcastTitle : undefined
				}
			: {})
	};
}

/** History entry paired with the throttled progress row above. */
export function buildHistoryOnTimeUpdate(args: TimeUpdateProgressArgs): RecordHistoryParams {
	const { track, chapterId, versionId, progressSeconds, now, replayMeta } = args;
	return {
		chapterId,
		versionId,
		positionSeconds: progressSeconds,
		deltaSeconds: Math.round(PROGRESS_SAVE_INTERVAL / 1000),
		isCompleted: false,
		now,
		...(isReplayTrack(track) ? { broadcast: broadcastProgressFields(track, replayMeta) } : {})
	};
}

/** History completion for the last replay segment and for a finished chapter. */
export function buildCompletedHistory(args: {
	track: Track;
	chapterId: string;
	versionId: string;
	durationSeconds: number;
}): RecordHistoryParams {
	const { track, chapterId, versionId, durationSeconds } = args;
	return {
		chapterId,
		versionId,
		positionSeconds: Math.floor(durationSeconds),
		isCompleted: true,
		...(isReplayTrack(track)
			? {
					broadcast: {
						broadcastId: String(track.broadcastId),
						broadcastLive: false,
						broadcastHref:
							typeof track.broadcastHref === 'string' ? track.broadcastHref : undefined,
						broadcastTitle:
							typeof track.broadcastTitle === 'string' ? track.broadcastTitle : undefined
					}
				}
			: {})
	};
}

export function buildReplayCompletedHistory(args: {
	track: Track;
	versionId: string;
	completedProgramTime: number;
	replayMeta: BroadcastReplayTrackMeta | null;
}): RecordHistoryParams {
	const { track, versionId, completedProgramTime, replayMeta } = args;
	return {
		chapterId: String(track.id),
		versionId,
		positionSeconds: Math.floor(completedProgramTime),
		isCompleted: true,
		broadcast: {
			...broadcastProgressFields(track, replayMeta),
			broadcastLive: false,
			broadcastDurationSeconds: Math.floor(completedProgramTime)
		}
	};
}
