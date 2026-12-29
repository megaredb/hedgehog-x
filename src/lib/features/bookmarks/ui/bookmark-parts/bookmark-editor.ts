import { formatDuration } from '$lib/shared/lib/utils';
import type { BroadcastReplayTrackMeta } from '$lib/entities/broadcast';

export interface BookmarkEditorProgramContext extends BroadcastReplayTrackMeta {
	chapterTitle?: string | null;
}

export interface BookmarkEditorTarget {
	title: string;
	subtitle?: string | null;
	audioUrl?: string | null;
	durationSeconds: number;
	initialStart: number;
	initialEnd?: number | null;
	initialNote?: string | null;
	/** Replay program mapping used to show both broadcast and chapter time in the editor. */
	programContext?: BookmarkEditorProgramContext | null;
}

export interface BookmarkSavePayload {
	timestampSeconds: number;
	endTimestampSeconds: number | null;
	note: string;
}

/** Editable range of the bookmark timeline: a point mark or a [start, end] clip. */
export interface EditorRange {
	startSeconds: number;
	hasEnd: boolean;
	endSeconds: number;
}

export type EditorHandle = 'start' | 'end';

export interface EditorTrackGeometry {
	leftPct: number;
	widthPct: number;
	endPct: number;
	playheadPct: number;
	fragmentDuration: number;
}

/** Maps a chapter-local second to the replay's program time (null outside replay context). */
export function editorProgramTime(
	target: BookmarkEditorTarget | null,
	audioSeconds: number
): number | null {
	const context = target?.programContext;
	if (!context || !Number.isFinite(audioSeconds)) return null;
	const rate =
		Number.isFinite(context.playbackRate) && context.playbackRate > 0 ? context.playbackRate : 1;
	const audio = Math.max(
		context.audioStartSeconds,
		Math.min(audioSeconds, context.audioEndSeconds)
	);
	const raw = context.programStartSeconds + (audio - context.audioStartSeconds) / rate;
	return Math.max(context.programStartSeconds, Math.min(context.programEndSeconds, raw));
}

export function editorMaxDuration(durationSeconds: number | null | undefined): number {
	return Math.max(10, Math.ceil(durationSeconds || 300));
}

/** Initial range clamped to the chapter duration, including the default 30s clip end. */
export function editorInitialRange(target: BookmarkEditorTarget, maxDuration: number): EditorRange {
	const safeStart = Math.max(0, Math.min(maxDuration - 1, Math.floor(target.initialStart || 0)));
	const hasEnd = target.initialEnd != null && target.initialEnd > safeStart;
	const endSeconds = hasEnd
		? Math.min(maxDuration, Math.max(safeStart + 1, Math.floor(target.initialEnd!)))
		: Math.min(maxDuration, safeStart + 30);
	return { startSeconds: safeStart, hasEnd, endSeconds };
}

export function editorSetStart(range: EditorRange, next: number, maxDuration: number): EditorRange {
	const clamped = Math.max(0, Math.min(maxDuration - 1, Math.floor(next)));
	const endSeconds =
		range.endSeconds <= clamped ? Math.min(maxDuration, clamped + 30) : range.endSeconds;
	return { ...range, startSeconds: clamped, endSeconds };
}

export function editorSetEnd(range: EditorRange, next: number, maxDuration: number): EditorRange {
	return {
		...range,
		endSeconds: Math.max(range.startSeconds + 1, Math.min(maxDuration, Math.floor(next)))
	};
}

export function editorToggleHasEnd(
	range: EditorRange,
	checked: boolean,
	maxDuration: number
): EditorRange {
	const endSeconds =
		checked && range.endSeconds <= range.startSeconds
			? Math.min(maxDuration, range.startSeconds + 30)
			: range.endSeconds;
	return { ...range, hasEnd: checked, endSeconds };
}

/** Dragging the start handle past the end handle clamps to end - 1 (when a clip exists). */
export function editorDragStart(
	range: EditorRange,
	seconds: number,
	maxDuration: number
): EditorRange {
	return editorSetStart(
		range,
		range.hasEnd ? Math.min(seconds, range.endSeconds - 1) : seconds,
		maxDuration
	);
}

export function editorDragEnd(
	range: EditorRange,
	seconds: number,
	maxDuration: number
): EditorRange {
	return editorSetEnd(range, Math.max(seconds, range.startSeconds + 1), maxDuration);
}

export function editorNudge(
	range: EditorRange,
	kind: EditorHandle,
	delta: number,
	maxDuration: number
): EditorRange {
	if (kind === 'start') {
		return editorSetStart(
			range,
			range.hasEnd
				? Math.min(range.startSeconds + delta, range.endSeconds - 1)
				: range.startSeconds + delta,
			maxDuration
		);
	}
	return editorSetEnd(range, range.endSeconds + delta, maxDuration);
}

/** Keyboard control of the timeline handles; returns null for keys that are not ours. */
export function editorKeydown(
	range: EditorRange,
	kind: EditorHandle,
	key: string,
	shiftKey: boolean,
	maxDuration: number
): EditorRange | null {
	const step = shiftKey ? 30 : 5;
	if (key === 'ArrowLeft' || key === 'ArrowDown')
		return editorNudge(range, kind, -step, maxDuration);
	if (key === 'ArrowRight' || key === 'ArrowUp') return editorNudge(range, kind, step, maxDuration);
	if (key === 'Home') {
		return kind === 'start'
			? editorSetStart(range, 0, maxDuration)
			: editorSetEnd(range, range.startSeconds + 1, maxDuration);
	}
	if (key === 'End') {
		return kind === 'start'
			? editorSetStart(range, range.hasEnd ? range.endSeconds - 1 : maxDuration, maxDuration)
			: editorSetEnd(range, maxDuration, maxDuration);
	}
	return null;
}

export function editorGeometry(
	range: EditorRange,
	maxDuration: number,
	previewTime: number
): EditorTrackGeometry {
	const leftPct =
		maxDuration > 0 ? Math.max(0, Math.min(100, (range.startSeconds / maxDuration) * 100)) : 0;
	const widthPct =
		range.hasEnd && maxDuration > 0
			? Math.max(
					0,
					Math.min(100 - leftPct, ((range.endSeconds - range.startSeconds) / maxDuration) * 100)
				)
			: 0;
	const playheadPct =
		maxDuration > 0 ? Math.max(0, Math.min(100, (previewTime / maxDuration) * 100)) : 0;
	const endPct =
		maxDuration > 0 ? Math.max(0, Math.min(100, (range.endSeconds / maxDuration) * 100)) : 0;
	const fragmentDuration = range.hasEnd ? Math.max(0, range.endSeconds - range.startSeconds) : 0;
	return { leftPct, widthPct, endPct, playheadPct, fragmentDuration };
}

/** Seconds for a pointer position on the timeline; null when the track has no geometry yet. */
export function editorSecondsFromClientX(
	clientX: number,
	rect: { left: number; width: number } | null,
	maxDuration: number
): number | null {
	if (!rect || rect.width <= 0) return null;
	const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
	return Math.round(ratio * maxDuration);
}

export function editorRangeLabel(range: EditorRange): string {
	if (!range.hasEnd) return formatDuration(range.startSeconds);
	const fragment = Math.max(0, range.endSeconds - range.startSeconds);
	return `${formatDuration(range.startSeconds)} – ${formatDuration(range.endSeconds)} (${formatDuration(fragment)})`;
}

/** Payload sent on save: a clip only when the end is enabled and after the start. */
export function editorSavePayload(range: EditorRange, note: string): BookmarkSavePayload {
	return {
		timestampSeconds: range.startSeconds,
		endTimestampSeconds:
			range.hasEnd && range.endSeconds > range.startSeconds ? range.endSeconds : null,
		note: note.trim()
	};
}
