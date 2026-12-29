import {
	replayResumeOffset,
	type SavedBroadcastProgress
} from '$lib/entities/broadcast/broadcast-player';
import {
	buildBroadcastSequentialTimeline,
	getBroadcastProgramDuration,
	getBroadcastTimelineItems,
	normalizeBroadcastPlaybackRate,
	type BroadcastPlaylistItem,
	type BroadcastState
} from '$lib/entities/broadcast/domain';

/** One playable segment of a published broadcast replay in program-time order. */
export interface BroadcastReplaySegment {
	id: string;
	itemId: string;
	itemIndex: number;
	item: BroadcastPlaylistItem;
	programStartSeconds: number;
	programEndSeconds: number;
	audioStartSeconds: number;
	audioEndSeconds: number;
	playbackRate: number;
}

export type BroadcastReplaySource = 'segments' | 'sequential' | 'single';

export interface BroadcastReplayTimeline {
	source: BroadcastReplaySource;
	items: BroadcastPlaylistItem[];
	segments: BroadcastReplaySegment[];
	programDurationSeconds: number;
}

export type BroadcastReplayResolution =
	| {
			status: 'segment';
			segment: BroadcastReplaySegment;
			segmentIndex: number;
			programTimeSeconds: number;
			audioPositionSeconds: number;
			/** True when the requested time was in a pause gap (or before the first segment) and we jumped ahead. */
			jumped: boolean;
	  }
	| { status: 'completed'; programTimeSeconds: number };

/** Serializable segment metadata attached to the current audio track for multi-segment replay. */
export interface BroadcastReplayTrackMeta {
	segmentId: string;
	programStartSeconds: number;
	programEndSeconds: number;
	audioStartSeconds: number;
	audioEndSeconds: number;
	programDurationSeconds: number;
	playbackRate: number;
}

function safeDuration(value: number): number {
	return Number.isFinite(value) && value > 0 ? value : 0;
}

function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

function normalizeReplaySegment(
	segmentId: string,
	item: BroadcastPlaylistItem,
	itemIndex: number,
	programStartSeconds: number,
	programEndSeconds: number | null,
	audioStartSeconds: number,
	audioEndSeconds: number | null,
	playbackRate: number
): BroadcastReplaySegment | null {
	const rate = normalizeBroadcastPlaybackRate(playbackRate);
	const itemDuration = safeDuration(item.durationSeconds);
	const programStart = Math.max(0, Number.isFinite(programStartSeconds) ? programStartSeconds : 0);
	const audioStart = clamp(
		Number.isFinite(audioStartSeconds) ? audioStartSeconds : 0,
		0,
		itemDuration
	);
	const audioEnd =
		audioEndSeconds === null || !Number.isFinite(audioEndSeconds)
			? itemDuration
			: clamp(audioEndSeconds, audioStart, itemDuration);
	let programEnd =
		programEndSeconds === null || !Number.isFinite(programEndSeconds)
			? programStart + Math.max(0, audioEnd - audioStart) / rate
			: Number(programEndSeconds);
	programEnd = Math.max(programStart, programEnd);
	// A zero-length program or audio range cannot be played; skip it instead of hanging on a boundary.
	if (programEnd <= programStart || audioEnd <= audioStart) return null;
	return {
		id: segmentId,
		itemId: item.id,
		itemIndex,
		item,
		programStartSeconds: programStart,
		programEndSeconds: programEnd,
		audioStartSeconds: audioStart,
		audioEndSeconds: audioEnd,
		playbackRate: rate
	};
}

/**
 * Builds the replay timeline in program time:
 * 1. actual timeline segments when present (host pause/seek/switch history);
 * 2. legacy single-item fallback (program time equals audio time);
 * 3. official sequential fallback for multi-item broadcasts without segments.
 */
export function buildBroadcastReplayTimeline(state: BroadcastState): BroadcastReplayTimeline {
	const items = getBroadcastTimelineItems(state);
	const declaredDuration = Math.max(0, getBroadcastProgramDuration(state));
	// Replay keeps the whole broadcast wall-clock window, including the time the
	// host spent in chat after the last played audio segment. The end of the
	// broadcast, not the end of its last audio segment, defines the timeline end.
	const endedDurationSeconds =
		state.startedAt && state.endedAt
			? Math.max(
					0,
					Math.floor(
						(new Date(state.endedAt).getTime() - new Date(state.startedAt).getTime()) / 1000
					)
				)
			: null;

	if (state.segments.length > 0) {
		const ordered = [...state.segments].sort(
			(a, b) => a.programStartSeconds - b.programStartSeconds
		);
		const itemIndexById = new Map(items.map((item, index) => [item.id, index]));
		const segments: BroadcastReplaySegment[] = [];
		for (let index = 0; index < ordered.length; index += 1) {
			const raw = ordered[index];
			const itemIndex = itemIndexById.get(raw.itemId);
			if (itemIndex === undefined) continue;
			const normalized = normalizeReplaySegment(
				raw.id || `db:${raw.itemId}:${index}`,
				items[itemIndex],
				itemIndex,
				raw.programStartSeconds,
				raw.programEndSeconds,
				raw.audioStartSeconds,
				raw.audioEndSeconds,
				raw.playbackRate
			);
			if (normalized) segments.push(normalized);
		}
		if (segments.length > 0) {
			const maxProgramEnd = Math.max(...segments.map((segment) => segment.programEndSeconds));
			return {
				source: 'segments',
				items,
				segments,
				programDurationSeconds:
					endedDurationSeconds === null
						? maxProgramEnd
						: Math.max(maxProgramEnd, endedDurationSeconds)
			};
		}
	}

	if (items.length <= 1) {
		const item = items[0];
		if (!item) {
			return {
				source: 'single',
				items,
				segments: [],
				programDurationSeconds: declaredDuration
			};
		}
		const itemDuration = safeDuration(item.durationSeconds);
		const programDuration =
			endedDurationSeconds === null
				? declaredDuration > 0
					? declaredDuration
					: itemDuration
				: Math.max(itemDuration, endedDurationSeconds);
		const segment = normalizeReplaySegment(
			`single:${item.id || 'legacy'}`,
			item,
			0,
			0,
			programDuration,
			0,
			itemDuration,
			1
		);
		return {
			source: 'single',
			items,
			segments: segment ? [segment] : [],
			programDurationSeconds: programDuration
		};
	}

	const slots = buildBroadcastSequentialTimeline(items);
	const segments: BroadcastReplaySegment[] = [];
	for (const slot of slots) {
		const normalized = normalizeReplaySegment(
			`sequential:${slot.item.id}:${slot.itemIndex}`,
			slot.item,
			slot.itemIndex,
			slot.programStartSeconds,
			slot.programEndSeconds,
			slot.audioStartSeconds,
			slot.audioEndSeconds,
			1
		);
		if (normalized) segments.push(normalized);
	}
	const maxProgramEnd = segments.at(-1)?.programEndSeconds ?? 0;
	return {
		source: 'sequential',
		items,
		segments,
		programDurationSeconds:
			endedDurationSeconds === null
				? Math.max(declaredDuration, maxProgramEnd)
				: Math.max(maxProgramEnd, endedDurationSeconds)
	};
}

function audioPositionForProgramTime(
	segment: BroadcastReplaySegment,
	programSeconds: number
): number {
	const raw =
		segment.audioStartSeconds +
		Math.max(0, programSeconds - segment.programStartSeconds) *
			normalizeBroadcastPlaybackRate(segment.playbackRate);
	return clamp(raw, segment.audioStartSeconds, segment.audioEndSeconds);
}

/**
 * Resolves a program-time position to the current replay segment and in-item audio offset.
 * Position inside a pause gap jumps to the next segment's start; after the last segment it completes.
 */
export function resolveBroadcastReplayPosition(
	timeline: BroadcastReplayTimeline,
	programSeconds: number
): BroadcastReplayResolution {
	const duration = Math.max(
		0,
		Number.isFinite(timeline.programDurationSeconds) ? timeline.programDurationSeconds : 0
	);
	const t = Number.isFinite(programSeconds) ? Math.max(0, programSeconds) : 0;
	let containingIndex = -1;
	for (let index = 0; index < timeline.segments.length; index += 1) {
		const segment = timeline.segments[index];
		if (t >= segment.programStartSeconds && t < segment.programEndSeconds) {
			containingIndex = index;
		}
	}
	if (containingIndex >= 0) {
		const segment = timeline.segments[containingIndex];
		return {
			status: 'segment',
			segment,
			segmentIndex: containingIndex,
			programTimeSeconds: t,
			audioPositionSeconds: audioPositionForProgramTime(segment, t),
			jumped: false
		};
	}
	const nextIndex = timeline.segments.findIndex((segment) => segment.programStartSeconds > t);
	if (nextIndex >= 0) {
		const segment = timeline.segments[nextIndex];
		return {
			status: 'segment',
			segment,
			segmentIndex: nextIndex,
			programTimeSeconds: segment.programStartSeconds,
			audioPositionSeconds: segment.audioStartSeconds,
			jumped: true
		};
	}
	return { status: 'completed', programTimeSeconds: duration };
}

/** Position inside a pause between two playable segments, with time left until its end. */
export interface BroadcastReplayGapResolution {
	previousSegment: BroadcastReplaySegment;
	nextSegment: BroadcastReplaySegment;
	programTimeSeconds: number;
	gapStartSeconds: number;
	gapEndSeconds: number;
	remainingSeconds: number;
}

/**
 * Finds the pause gap containing `programSeconds` without jumping to the next segment.
 * Used by the replay seek bar: seeking into a pause should wait there, not skip it.
 */
export function resolveBroadcastReplayGap(
	timeline: BroadcastReplayTimeline,
	programSeconds: number
): BroadcastReplayGapResolution | null {
	if (!Number.isFinite(programSeconds)) return null;
	const t = Math.max(0, programSeconds);
	for (let index = 0; index < timeline.segments.length - 1; index += 1) {
		const previousSegment = timeline.segments[index];
		const nextSegment = timeline.segments[index + 1];
		if (t >= previousSegment.programEndSeconds && t < nextSegment.programStartSeconds) {
			return {
				previousSegment,
				nextSegment,
				programTimeSeconds: t,
				gapStartSeconds: previousSegment.programEndSeconds,
				gapEndSeconds: nextSegment.programStartSeconds,
				remainingSeconds: nextSegment.programStartSeconds - t
			};
		}
	}
	return null;
}

/** Requested URL time wins; otherwise resume unfinished replay progress, clamped to program duration. */
export function resolveReplayStartProgramTime(
	progress: SavedBroadcastProgress | null | undefined,
	programDurationSeconds: number,
	requestedProgramSeconds = 0
): number {
	const duration = Math.max(
		0,
		Number.isFinite(programDurationSeconds) ? programDurationSeconds : 0
	);
	if (Number.isFinite(requestedProgramSeconds) && requestedProgramSeconds > 0) {
		return Math.min(requestedProgramSeconds, duration);
	}
	return replayResumeOffset(progress, duration);
}

export function replayTrackMetaForSegment(
	segment: BroadcastReplaySegment,
	programDurationSeconds: number
): BroadcastReplayTrackMeta {
	return {
		segmentId: segment.id,
		programStartSeconds: segment.programStartSeconds,
		programEndSeconds: segment.programEndSeconds,
		audioStartSeconds: segment.audioStartSeconds,
		audioEndSeconds: segment.audioEndSeconds,
		programDurationSeconds: Math.max(0, programDurationSeconds),
		playbackRate: normalizeBroadcastPlaybackRate(segment.playbackRate)
	};
}

/** Reads segment metadata from a broadcast replay track (returns null for live/non-replay tracks). */
export function readBroadcastReplayTrackMeta(track: unknown): BroadcastReplayTrackMeta | null {
	if (!track || typeof track !== 'object') return null;
	const raw = (track as { broadcastReplay?: unknown }).broadcastReplay;
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
	const value = raw as Record<string, unknown>;
	if (typeof value.segmentId !== 'string' || !value.segmentId) return null;
	const programStartSeconds = Number(value.programStartSeconds);
	const programEndSeconds = Number(value.programEndSeconds);
	const audioStartSeconds = Number(value.audioStartSeconds);
	const audioEndSeconds = Number(value.audioEndSeconds);
	const programDurationSeconds = Number(value.programDurationSeconds);
	const rawPlaybackRate = value.playbackRate;
	if (
		rawPlaybackRate !== undefined &&
		rawPlaybackRate !== null &&
		!Number.isFinite(Number(rawPlaybackRate))
	) {
		return null;
	}
	const playbackRate =
		rawPlaybackRate === undefined || rawPlaybackRate === null
			? 1
			: normalizeBroadcastPlaybackRate(rawPlaybackRate);
	if (
		![
			programStartSeconds,
			programEndSeconds,
			audioStartSeconds,
			audioEndSeconds,
			programDurationSeconds
		].every(Number.isFinite)
	) {
		return null;
	}
	if (programEndSeconds < programStartSeconds || audioEndSeconds < audioStartSeconds) return null;
	return {
		segmentId: value.segmentId,
		programStartSeconds,
		programEndSeconds,
		audioStartSeconds,
		audioEndSeconds,
		programDurationSeconds,
		playbackRate
	};
}

/** Converts the item-local audio clock to program time using the active segment metadata. */
export function broadcastReplayProgramTimeFromAudio(
	meta: BroadcastReplayTrackMeta,
	audioSeconds: number
): number {
	const audio = Number.isFinite(audioSeconds) ? audioSeconds : meta.audioStartSeconds;
	const clampedAudio = clamp(audio, meta.audioStartSeconds, meta.audioEndSeconds);
	const raw =
		meta.programStartSeconds +
		(clampedAudio - meta.audioStartSeconds) / normalizeBroadcastPlaybackRate(meta.playbackRate);
	return clamp(raw, meta.programStartSeconds, meta.programEndSeconds);
}
