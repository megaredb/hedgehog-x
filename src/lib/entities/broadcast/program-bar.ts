import {
	buildBroadcastSequentialTimeline,
	getBroadcastTimelineItems,
	normalizeBroadcastPlaybackRate,
	type BroadcastPlaylistItem,
	type BroadcastState
} from '$lib/entities/broadcast/domain';
import {
	buildBroadcastReplayTimeline,
	broadcastReplayProgramTimeFromAudio,
	resolveBroadcastReplayPosition,
	type BroadcastReplayTimeline,
	type BroadcastReplayTrackMeta
} from '$lib/entities/broadcast/replay';

/** Serializable item entry of the live program plan (all playlist items in broadcast order). */
export interface BroadcastProgramBarItem {
	id: string;
	itemIndex: number;
	title: string;
	bookTitle: string;
	volumeTitle: string;
	programStartSeconds: number;
	programEndSeconds: number;
	durationSeconds: number;
	/** Chapter-audio offset at which this program item starts (0 in the live plan). */
	audioStartSeconds?: number;
}

/** Serializable actual replay segment for the program scale (gaps are derived between segments). */
export interface BroadcastProgramBarSegment {
	id: string;
	itemId: string;
	itemIndex: number;
	title: string;
	programStartSeconds: number;
	programEndSeconds: number;
	audioStartSeconds: number;
	audioEndSeconds: number;
	playbackRate: number;
}

/** Program-scale metadata embedded into the current audio track for the GlobalPlayer seek bar. */
export interface BroadcastProgramBar {
	version: 1;
	mode: 'live' | 'replay';
	broadcastId: string;
	programDurationSeconds: number;
	canSeek: boolean;
	items?: BroadcastProgramBarItem[];
	segments?: BroadcastProgramBarSegment[];
}

export interface BroadcastProgramBarRun {
	id: string;
	kind: 'item' | 'gap';
	itemId: string | null;
	itemIndex: number;
	title: string;
	/** Chapter-audio offset at which the run starts (0 for gaps and live runs). */
	audioStartSeconds?: number;
	programStartSeconds: number;
	programEndSeconds: number;
	playbackRate: number;
}

export interface BroadcastProgramBarTimeOptions {
	itemId?: string | null;
	replayMeta?: BroadcastReplayTrackMeta | null;
}

export interface BroadcastLiveProgramSeekTarget {
	item: BroadcastPlaylistItem;
	itemId: string;
	itemIndex: number;
	programTimeSeconds: number;
	audioPositionSeconds: number;
}

function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

function finiteNumber(value: unknown, fallback = 0): number {
	const num = Number(value);
	return Number.isFinite(num) ? num : fallback;
}

/** Builds the planned live scale: all playlist items back-to-back from program second 0. */
export function buildBroadcastLiveProgramBar(
	state: BroadcastState,
	options: { canSeek?: boolean; nowMs?: number } = {}
): BroadcastProgramBar {
	const items = getBroadcastTimelineItems(state);
	const slots = buildBroadcastSequentialTimeline(items);
	const barItems: BroadcastProgramBarItem[] = slots
		.filter(
			(slot) =>
				slot.programEndSeconds > slot.programStartSeconds &&
				slot.audioEndSeconds > slot.audioStartSeconds
		)
		.map((slot, index) => ({
			id: slot.item.id || `live-item-${index}`,
			itemIndex: slot.itemIndex,
			title: slot.item.title,
			bookTitle: slot.item.bookTitle,
			volumeTitle: slot.item.volumeTitle,
			programStartSeconds: slot.programStartSeconds,
			programEndSeconds: slot.programEndSeconds,
			durationSeconds: Math.max(0, slot.audioEndSeconds - slot.audioStartSeconds),
			audioStartSeconds: Math.max(0, slot.audioStartSeconds)
		}));
	const total = slots.at(-1)?.programEndSeconds ?? 0;
	const plannedBar: BroadcastProgramBar = {
		version: 1,
		mode: 'live',
		broadcastId: state.id,
		programDurationSeconds: Math.max(0, total),
		canSeek: Boolean(options.canSeek),
		items: barItems,
		segments: []
	};
	if (state.segments.length === 0) return plannedBar;
	// The host's actual history: real play/pause/seek/rate segments replace the
	// planned sequential scale, so pause gaps are visible on the live bar too.
	const timeline = buildBroadcastReplayTimeline(state);
	if (timeline.source !== 'segments' || timeline.segments.length === 0) return plannedBar;
	const segments: BroadcastProgramBarSegment[] = timeline.segments.map((segment) => ({
		id: segment.id,
		itemId: segment.itemId || `live-item-${segment.itemIndex}`,
		itemIndex: segment.itemIndex,
		title: segment.item.title,
		programStartSeconds: segment.programStartSeconds,
		programEndSeconds: segment.programEndSeconds,
		audioStartSeconds: segment.audioStartSeconds,
		audioEndSeconds: segment.audioEndSeconds,
		playbackRate: normalizeBroadcastPlaybackRate(segment.playbackRate)
	}));
	const maxEnd = segments.reduce(
		(max, segment) => Math.max(max, segment.programEndSeconds),
		timeline.programDurationSeconds
	);
	const elapsed =
		state.startedAt && options.nowMs !== undefined
			? Math.max(0, Math.floor((options.nowMs - new Date(state.startedAt).getTime()) / 1000))
			: 0;
	return {
		...plannedBar,
		programDurationSeconds: Math.max(maxEnd, elapsed),
		segments
	};
}

/** Builds the actual replay scale from the replay timeline (with rate and segment ids). */
export function buildBroadcastReplayProgramBar(
	timeline: BroadcastReplayTimeline,
	broadcastId: string,
	options: { canSeek?: boolean } = {}
): BroadcastProgramBar {
	const segments: BroadcastProgramBarSegment[] = timeline.segments.map((segment) => ({
		id: segment.id,
		itemId: segment.itemId || `replay-item-${segment.itemIndex}`,
		itemIndex: segment.itemIndex,
		title: segment.item.title,
		programStartSeconds: segment.programStartSeconds,
		programEndSeconds: segment.programEndSeconds,
		audioStartSeconds: segment.audioStartSeconds,
		audioEndSeconds: segment.audioEndSeconds,
		playbackRate: normalizeBroadcastPlaybackRate(segment.playbackRate)
	}));
	const maxEnd = segments.reduce(
		(max, segment) => Math.max(max, segment.programEndSeconds),
		timeline.programDurationSeconds
	);
	return {
		version: 1,
		mode: 'replay',
		broadcastId,
		programDurationSeconds: Math.max(0, maxEnd),
		canSeek: options.canSeek !== false,
		items: [],
		segments
	};
}

/** Expands the program bar into ordered runs, inserting striped gap runs for replay pauses. */
export function getBroadcastProgramBarRuns(bar: BroadcastProgramBar): BroadcastProgramBarRun[] {
	if (bar.mode === 'live' && (bar.segments?.length ?? 0) === 0) {
		return (bar.items ?? [])
			.slice()
			.sort((a, b) => a.programStartSeconds - b.programStartSeconds)
			.map((item, index) => ({
				id: `live:${item.id}:${index}`,
				kind: 'item' as const,
				itemId: item.id,
				itemIndex: item.itemIndex,
				title: item.title,
				audioStartSeconds: item.audioStartSeconds ?? 0,
				programStartSeconds: item.programStartSeconds,
				programEndSeconds: item.programEndSeconds,
				playbackRate: 1
			}));
	}
	const duration = Math.max(0, bar.programDurationSeconds);
	const sorted = (bar.segments ?? [])
		.slice()
		.sort((a, b) => a.programStartSeconds - b.programStartSeconds);
	const runs: BroadcastProgramBarRun[] = [];
	let cursor = 0;
	for (const segment of sorted) {
		const start = clamp(segment.programStartSeconds, 0, duration);
		const end = clamp(segment.programEndSeconds, start, duration);
		if (start > cursor + 0.001) {
			runs.push({
				id: `gap:${cursor}:${start}`,
				kind: 'gap',
				itemId: null,
				itemIndex: -1,
				title: '',
				audioStartSeconds: 0,
				programStartSeconds: cursor,
				programEndSeconds: start,
				playbackRate: 1
			});
		}
		if (end > start) {
			runs.push({
				id: `seg:${segment.id}`,
				kind: 'item',
				itemId: segment.itemId,
				itemIndex: segment.itemIndex,
				title: segment.title,
				audioStartSeconds: segment.audioStartSeconds,
				programStartSeconds: start,
				programEndSeconds: end,
				playbackRate: normalizeBroadcastPlaybackRate(segment.playbackRate)
			});
		}
		cursor = Math.max(cursor, end);
	}
	if (duration > cursor + 0.001) {
		runs.push({
			id: `gap:${cursor}:${duration}`,
			kind: 'gap',
			itemId: null,
			itemIndex: -1,
			title: '',
			audioStartSeconds: 0,
			programStartSeconds: cursor,
			programEndSeconds: duration,
			playbackRate: 1
		});
	}
	return runs;
}

/** Finds the run containing program time (at the end returns the last run for cursor display). */
export function findBroadcastProgramBarRun(
	runs: readonly BroadcastProgramBarRun[],
	programSeconds: number
): BroadcastProgramBarRun | null {
	if (runs.length === 0) return null;
	const t = Number.isFinite(programSeconds) ? Math.max(0, programSeconds) : 0;
	for (const run of runs) {
		if (t >= run.programStartSeconds && t < run.programEndSeconds) return run;
	}
	return runs[runs.length - 1] ?? null;
}

const BADGE_FALLBACK_LENGTH = 16;
const CHAPTER_BADGE_PATTERN =
	/^(?:глава|гл\.?)\s*(\d+(?:[.,]\d+)?|[ivxlcdm]+)(?=$|[\s.,:;!?)\]\-–—])/i;
const NAMED_PART_PATTERN = /^(пролог|эпилог|интерлюдия)(?=$|[\s.,:;!?)\]\-–—])/i;

/** Compact chapter badge for the hover tooltip: "Глава 3" from "Глава 3. Длинное название". */
export function broadcastProgramBarBadge(title: string): string {
	const clean = String(title ?? '')
		.replace(/\s+/g, ' ')
		.trim();
	if (!clean) return '';
	const chapter = CHAPTER_BADGE_PATTERN.exec(clean);
	if (chapter) return `Глава ${chapter[1]}`;
	const named = NAMED_PART_PATTERN.exec(clean);
	if (named) return named[1][0].toUpperCase() + named[1].slice(1).toLowerCase();
	const chars = Array.from(clean);
	if (chars.length <= BADGE_FALLBACK_LENGTH) return clean;
	return `${chars.slice(0, BADGE_FALLBACK_LENGTH).join('').trimEnd()}…`;
}

/**
 * Chapter-audio position at a program second for a run. Replay runs convert program
 * time to audio time using their playback rate; live runs use rate 1 from audio start 0.
 * Pause gaps have no audio position and return 0.
 */
export function broadcastProgramBarLocalTime(
	run: BroadcastProgramBarRun,
	programSeconds: number
): number {
	if (run.kind === 'gap') return 0;
	const start = run.programStartSeconds;
	const end = Math.max(start, run.programEndSeconds);
	const t = clamp(Number.isFinite(programSeconds) ? programSeconds : 0, start, end);
	const rate = normalizeBroadcastPlaybackRate(run.playbackRate);
	return Math.max(0, (run.audioStartSeconds ?? 0) + (t - start) * rate);
}

/** Converts the current item-local audio clock to live/replay program time for the bar. */
export function broadcastProgramBarTime(
	bar: BroadcastProgramBar,
	audioSeconds: number,
	options: BroadcastProgramBarTimeOptions = {}
): number {
	const duration = Math.max(0, bar.programDurationSeconds);
	if (bar.mode === 'replay') {
		if (options.replayMeta) {
			const meta = options.replayMeta;
			const maxSegmentEnd = (bar.segments ?? []).reduce(
				(max, segment) => Math.max(max, segment.programEndSeconds),
				0
			);
			if (
				audioSeconds >= meta.audioEndSeconds - 0.75 &&
				meta.programEndSeconds >= maxSegmentEnd - 0.001
			) {
				return duration;
			}
		}
		const value = options.replayMeta
			? broadcastReplayProgramTimeFromAudio(options.replayMeta, audioSeconds)
			: audioSeconds;
		return clamp(Number.isFinite(value) ? value : 0, 0, duration);
	}
	if ((bar.segments?.length ?? 0) > 0) {
		const liveSegments = bar.segments ?? [];
		let best: BroadcastProgramBarSegment | null = null;
		for (const segment of liveSegments) {
			if (options.itemId && segment.itemId !== options.itemId) continue;
			if (audioSeconds < segment.audioStartSeconds - 0.01) continue;
			if (audioSeconds > segment.audioEndSeconds + 0.01) continue;
			if (!best || segment.programStartSeconds > best.programStartSeconds) best = segment;
		}
		if (best) {
			const rate = normalizeBroadcastPlaybackRate(best.playbackRate);
			const audio = clamp(audioSeconds, best.audioStartSeconds, best.audioEndSeconds);
			return clamp(best.programStartSeconds + (audio - best.audioStartSeconds) / rate, 0, duration);
		}
	}
	const items = bar.items ?? [];
	if (items.length === 0) return 0;
	const itemId = options.itemId ?? null;
	const item =
		items.find((candidate) => candidate.id === itemId) ??
		(items.length === 1 ? items[0] : undefined) ??
		items[0];
	const local = clamp(Number.isFinite(audioSeconds) ? audioSeconds : 0, 0, item.durationSeconds);
	return clamp(
		Math.max(
			item.programStartSeconds,
			Math.min(item.programEndSeconds, item.programStartSeconds + local)
		),
		0,
		duration
	);
}

/** Maps a live program-time seek to the item and local audio timer (planned item order). */
export function resolveBroadcastLiveProgramSeek(
	state: BroadcastState,
	programSeconds: number
): BroadcastLiveProgramSeekTarget | null {
	if (state.segments.length > 0) {
		const timeline = buildBroadcastReplayTimeline(state);
		if (timeline.source === 'segments' && timeline.segments.length > 0) {
			const total = timeline.programDurationSeconds;
			const t = clamp(Number.isFinite(programSeconds) ? programSeconds : 0, 0, total);
			const resolution = resolveBroadcastReplayPosition(timeline, t);
			const segment =
				resolution.status === 'segment'
					? resolution.segment
					: timeline.segments[timeline.segments.length - 1];
			return {
				item: segment.item,
				itemId: segment.itemId,
				itemIndex: segment.itemIndex,
				programTimeSeconds: clamp(t, segment.programStartSeconds, segment.programEndSeconds),
				audioPositionSeconds:
					resolution.status === 'segment'
						? resolution.audioPositionSeconds
						: segment.audioEndSeconds
			};
		}
	}
	const items = getBroadcastTimelineItems(state);
	const slots = buildBroadcastSequentialTimeline(items).filter(
		(slot) =>
			slot.programEndSeconds > slot.programStartSeconds &&
			slot.audioEndSeconds > slot.audioStartSeconds
	);
	if (slots.length === 0) return null;
	const total = slots[slots.length - 1].programEndSeconds;
	const t = clamp(Number.isFinite(programSeconds) ? programSeconds : 0, 0, total);
	const slot =
		slots.find((candidate) => t < candidate.programEndSeconds) ?? slots[slots.length - 1];
	const local =
		t >= slot.programEndSeconds
			? slot.audioEndSeconds
			: slot.audioStartSeconds + Math.max(0, t - slot.programStartSeconds);
	return {
		item: slot.item,
		itemId: slot.item.id,
		itemIndex: slot.itemIndex,
		programTimeSeconds: clamp(t, slot.programStartSeconds, slot.programEndSeconds),
		audioPositionSeconds: clamp(local, slot.audioStartSeconds, slot.audioEndSeconds)
	};
}

function readBarItem(raw: unknown): BroadcastProgramBarItem | null {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
	const value = raw as Record<string, unknown>;
	if (typeof value.id !== 'string' || !value.id) return null;
	if (typeof value.title !== 'string') return null;
	const programStartSeconds = finiteNumber(value.programStartSeconds, NaN);
	const programEndSeconds = finiteNumber(value.programEndSeconds, NaN);
	const durationSeconds = finiteNumber(value.durationSeconds, NaN);
	const itemIndex = finiteNumber(value.itemIndex, 0);
	if (
		![programStartSeconds, programEndSeconds, durationSeconds].every(Number.isFinite) ||
		programEndSeconds < programStartSeconds
	) {
		return null;
	}
	const audioStartSeconds = clamp(
		finiteNumber(value.audioStartSeconds, 0),
		0,
		Math.max(0, durationSeconds)
	);
	return {
		id: value.id,
		itemIndex,
		title: value.title,
		bookTitle: typeof value.bookTitle === 'string' ? value.bookTitle : '',
		volumeTitle: typeof value.volumeTitle === 'string' ? value.volumeTitle : '',
		programStartSeconds,
		programEndSeconds,
		durationSeconds: Math.max(0, durationSeconds),
		audioStartSeconds
	};
}

function readBarSegment(raw: unknown): BroadcastProgramBarSegment | null {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
	const value = raw as Record<string, unknown>;
	if (typeof value.id !== 'string' || !value.id) return null;
	if (typeof value.itemId !== 'string' || !value.itemId) return null;
	if (typeof value.title !== 'string') return null;
	const programStartSeconds = finiteNumber(value.programStartSeconds, NaN);
	const programEndSeconds = finiteNumber(value.programEndSeconds, NaN);
	const audioStartSeconds = finiteNumber(value.audioStartSeconds, NaN);
	const audioEndSeconds = finiteNumber(value.audioEndSeconds, NaN);
	if (
		![programStartSeconds, programEndSeconds, audioStartSeconds, audioEndSeconds].every(
			Number.isFinite
		) ||
		programEndSeconds < programStartSeconds ||
		audioEndSeconds < audioStartSeconds
	) {
		return null;
	}
	return {
		id: value.id,
		itemId: value.itemId,
		itemIndex: finiteNumber(value.itemIndex, 0),
		title: value.title,
		programStartSeconds,
		programEndSeconds,
		audioStartSeconds,
		audioEndSeconds,
		playbackRate: normalizeBroadcastPlaybackRate(value.playbackRate)
	};
}

/** Reads and validates program-bar metadata from a current audio track. */
export function readBroadcastProgramBar(track: unknown): BroadcastProgramBar | null {
	if (!track || typeof track !== 'object') return null;
	const raw = (track as { broadcastProgramBar?: unknown }).broadcastProgramBar;
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
	const value = raw as Record<string, unknown>;
	if (value.mode !== 'live' && value.mode !== 'replay') return null;
	if (typeof value.broadcastId !== 'string' || !value.broadcastId) return null;
	const programDurationSeconds = finiteNumber(value.programDurationSeconds, NaN);
	if (!Number.isFinite(programDurationSeconds) || programDurationSeconds < 0) return null;
	const items = Array.isArray(value.items)
		? value.items.map(readBarItem).filter((item): item is BroadcastProgramBarItem => Boolean(item))
		: [];
	const segments = Array.isArray(value.segments)
		? value.segments
				.map(readBarSegment)
				.filter((segment): segment is BroadcastProgramBarSegment => Boolean(segment))
		: [];
	if (value.mode === 'live' && items.length === 0) return null;
	if (value.mode === 'replay' && segments.length === 0) return null;
	return {
		version: 1,
		mode: value.mode,
		broadcastId: value.broadcastId,
		programDurationSeconds,
		canSeek: value.canSeek === true,
		items,
		segments
	};
}
