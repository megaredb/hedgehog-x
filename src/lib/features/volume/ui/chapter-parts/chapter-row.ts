import type { OfflineChapter, OfflineProgress } from '$lib/features/offline-db';
import { resolvePlaybackDuration, type ChapterAudioVersion } from './chapter-list';

/** Minimal shape of the current audio track needed to detect the current chapter. */
export interface CurrentTrackLike {
	id?: string | number;
	versionId?: string;
	broadcastId?: unknown;
}

export interface ChapterPlaybackState {
	isCurrent: boolean;
	isPlaying: boolean;
	isLoading: boolean;
	currentTime: number;
	duration: number;
}

export interface ChapterDownloadVersion {
	versionId: string;
	title: string;
	audioUrl: string;
	durationSeconds: number;
	audioSizeBytes?: number | null;
}

export interface ChapterRowInput {
	chapter: OfflineChapter;
	versionTrack: ChapterAudioVersion | undefined;
	activeVersionId: string;
	partIndex: number;
	isDefaultVersion: boolean;
	isPlayable: boolean;
	saved: OfflineProgress | undefined;
	liked: boolean;
	likeCount: number;
	playback: ChapterPlaybackState;
}

export type ChapterProgressStatus =
	| { kind: 'unavailable'; seconds: number }
	| { kind: 'current'; seconds: number; totalSeconds: number }
	| { kind: 'completed' }
	| { kind: 'progress'; seconds: number; totalSeconds: number }
	| { kind: 'duration'; seconds: number };

export interface ChapterRowModel {
	chapter: OfflineChapter;
	title: string;
	partIndex: number;
	activeVersionId: string;
	isAvailable: boolean;
	isPlayable: boolean;
	isCurrent: boolean;
	isPlaying: boolean;
	isLoading: boolean;
	liked: boolean;
	likeCount: number;
	currentTime: number;
	effectiveDuration: number;
	progressPercent: number;
	status: ChapterProgressStatus;
	downloadVersion: ChapterDownloadVersion | undefined;
}

/** A track belongs to this chapter of the selected version unless it is a broadcast. */
export function isChapterCurrent(
	track: CurrentTrackLike | null | undefined,
	chapterId: string,
	activeVersionId: string
): boolean {
	if (!track) return false;
	return (
		track.id === chapterId &&
		(track.versionId ?? 'default') === activeVersionId &&
		!track.broadcastId
	);
}

/** Derives all row presentation state from the pure inputs passed by the container. */
export function buildChapterRowModel(input: ChapterRowInput): ChapterRowModel {
	const { chapter, versionTrack, activeVersionId } = input;
	const isCurrent = input.playback.isCurrent;
	const isAvailable = input.isDefaultVersion || !!versionTrack;
	const currentTime = isCurrent ? input.playback.currentTime : (input.saved?.progressSeconds ?? 0);
	const effectiveDuration = isCurrent
		? resolvePlaybackDuration(
				chapter.durationSeconds,
				versionTrack?.durationSeconds,
				input.playback.duration
			)
		: versionTrack?.durationSeconds || chapter.durationSeconds;
	const progressPercent =
		effectiveDuration > 0 ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100)) : 0;

	let status: ChapterProgressStatus;
	if (!isAvailable) {
		status = { kind: 'unavailable', seconds: chapter.durationSeconds };
	} else if (isCurrent) {
		status = { kind: 'current', seconds: currentTime, totalSeconds: effectiveDuration };
	} else if (input.saved?.isCompleted) {
		status = { kind: 'completed' };
	} else if (input.saved && input.saved.progressSeconds > 0) {
		status = {
			kind: 'progress',
			seconds: input.saved.progressSeconds,
			totalSeconds: effectiveDuration
		};
	} else {
		status = { kind: 'duration', seconds: effectiveDuration };
	}

	return {
		chapter,
		title: versionTrack?.title || chapter.title,
		partIndex: input.partIndex,
		activeVersionId,
		isAvailable,
		isPlayable: input.isPlayable,
		isCurrent,
		isPlaying: isCurrent && input.playback.isPlaying,
		isLoading: isCurrent && input.playback.isLoading,
		liked: input.liked,
		likeCount: input.likeCount,
		currentTime,
		effectiveDuration,
		progressPercent,
		status,
		downloadVersion: versionTrack
			? {
					versionId: activeVersionId,
					title: versionTrack.title,
					audioUrl: versionTrack.audioUrl,
					durationSeconds: versionTrack.durationSeconds,
					audioSizeBytes: versionTrack.audioSizeBytes
				}
			: undefined
	};
}
