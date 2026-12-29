import type {
	BroadcastPlaylistItem,
	BroadcastTimelineSegment
} from '$lib/entities/broadcast/domain';

export interface BroadcastItemListenProgress {
	itemId: string;
	/** Union of actually heard audio seconds inside this chapter. */
	listenedSeconds: number;
	totalSeconds: number;
	/** 0..100 float. */
	percent: number;
	heard: boolean;
}

export interface BroadcastProgramListenProgress {
	byItemId: ReadonlyMap<string, BroadcastItemListenProgress>;
	listenedSeconds: number;
	totalSeconds: number;
	percent: number;
	startedCount: number;
}

interface ProgressOptions {
	currentItemId?: string | null;
	/** Current audio offset in the current item; used only for its still-open segment. */
	currentAudioSeconds?: number | null;
}

function clampAudio(start: number, end: number, duration: number): [number, number] | null {
	const from = Math.max(0, Math.min(duration, Number.isFinite(start) ? start : 0));
	const to = Math.max(0, Math.min(duration, Number.isFinite(end) ? end : 0));
	return to > from ? [from, to] : null;
}

function mergedCoverage(ranges: Array<[number, number]>): number {
	if (ranges.length === 0) return 0;
	ranges.sort((a, b) => a[0] - b[0]);
	let total = 0;
	let [start, end] = ranges[0];
	for (let index = 1; index < ranges.length; index += 1) {
		const [nextStart, nextEnd] = ranges[index];
		if (nextStart <= end) {
			end = Math.max(end, nextEnd);
		} else {
			total += end - start;
			start = nextStart;
			end = nextEnd;
		}
	}
	return total + (end - start);
}

/**
 * Per-chapter and total listen progress for the Info tab. Progress is the union of heard
 * audio ranges, so rewinds and repeated fragments do not inflate the percentage.
 */
export function getBroadcastProgramListenProgress(
	items: readonly BroadcastPlaylistItem[],
	segments: readonly BroadcastTimelineSegment[],
	options: ProgressOptions = {}
): BroadcastProgramListenProgress {
	const byItemId = new Map<string, BroadcastItemListenProgress>();
	let listenedSeconds = 0;
	let totalSeconds = 0;
	let startedCount = 0;
	for (const item of items) {
		const duration = Math.max(0, Number.isFinite(item.durationSeconds) ? item.durationSeconds : 0);
		const ranges: Array<[number, number]> = [];
		for (const segment of segments) {
			if (segment.itemId !== item.id) continue;
			let audioEnd: number | null | undefined = segment.audioEndSeconds;
			if (audioEnd === null) {
				if (item.id !== options.currentItemId || options.currentAudioSeconds == null) continue;
				audioEnd = options.currentAudioSeconds;
			}
			if (audioEnd == null || !Number.isFinite(audioEnd)) continue;
			const range = clampAudio(segment.audioStartSeconds, audioEnd, duration);
			if (range) ranges.push(range);
		}
		const listened = mergedCoverage(ranges);
		const percent = duration > 0 ? Math.max(0, Math.min(100, (listened / duration) * 100)) : 0;
		const heard = listened > 0.001;
		if (heard) startedCount += 1;
		listenedSeconds += listened;
		totalSeconds += duration;
		byItemId.set(item.id, {
			itemId: item.id,
			listenedSeconds: listened,
			totalSeconds: duration,
			percent,
			heard
		});
	}
	return {
		byItemId,
		listenedSeconds,
		totalSeconds,
		percent:
			totalSeconds > 0 ? Math.max(0, Math.min(100, (listenedSeconds / totalSeconds) * 100)) : 0,
		startedCount
	};
}
