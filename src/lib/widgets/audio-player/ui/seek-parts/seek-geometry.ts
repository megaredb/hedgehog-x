/**
 * Shared geometry for the seek bar thumb, markers, hover tooltip and touch/pointer
 * seeking. The visual thumb is 14px wide, so its centre can travel only between
 * left + 7px and left + width - 7px. Pointer and value use the same linear
 * mapping in both directions; pointers outside that range are clamped to 0–100.
 */
export const SEEK_THUMB_SIZE_PX = 14;
export const SEEK_THUMB_INSET_PX = SEEK_THUMB_SIZE_PX / 2;

export interface SeekTrackBounds {
	left: number;
	width: number;
}

/** Clamps any seek-scale value to 0–100; non-finite input maps to 0. */
export function clampSeekPercent(value: number): number {
	return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
}

/** Converts a pointer X coordinate into a 0–100 seek value. */
export function seekPercentFromClientX(clientX: number, bounds: SeekTrackBounds): number {
	const travel = bounds.width - SEEK_THUMB_SIZE_PX;
	if (!Number.isFinite(travel) || travel <= 0 || !Number.isFinite(clientX)) return 0;
	const offset = clientX - bounds.left - SEEK_THUMB_INSET_PX;
	return Math.max(0, Math.min(100, (offset / travel) * 100));
}

/** Converts a 0–100 seek value into an X offset (px) from the track's left edge. */
export function seekOffsetPx(percent: number, width: number): number {
	const safePercent = clampSeekPercent(percent);
	const travel = Math.max(0, width - SEEK_THUMB_SIZE_PX);
	return SEEK_THUMB_INSET_PX + (safePercent / 100) * travel;
}

/** CSS `left` for the thumb or a marker, computed with the same linear travel. */
export function seekLeftStyle(percent: number): string {
	const safePercent = clampSeekPercent(percent);
	return `calc(${SEEK_THUMB_INSET_PX}px + (100% - ${SEEK_THUMB_SIZE_PX}px) * ${safePercent / 100})`;
}

/** Percent position of a time on a duration scale (0 for an empty/invalid scale). */
export function seekPercentFromPosition(seconds: number, duration: number): number {
	if (!Number.isFinite(seconds) || !Number.isFinite(duration) || duration <= 0) return 0;
	return clampSeekPercent((seconds / duration) * 100);
}

export interface SeekPlaybackPercents {
	progress: number;
	buffered: number;
}

/**
 * Progress/buffer scale for the player seek bar. Live streams are pinned to 100%;
 * an unknown duration has no progress rather than a NaN scale.
 */
export function seekPlaybackPercents(input: {
	currentTime: number;
	bufferedTime: number;
	duration: number;
	live?: boolean;
}): SeekPlaybackPercents {
	if (input.live) return { progress: 100, buffered: 100 };
	if (!Number.isFinite(input.duration) || input.duration <= 0) {
		return { progress: 0, buffered: 0 };
	}
	return {
		progress: seekPercentFromPosition(input.currentTime, input.duration),
		buffered: seekPercentFromPosition(input.bufferedTime, input.duration)
	};
}

/**
 * Centres a fixed seek tooltip on its anchor and keeps it inside the viewport.
 * `fallbackWidth` is used until the real tooltip has been measured.
 */
export function seekTooltipLeft(
	anchorX: number,
	tooltipWidth: number,
	viewportWidth: number,
	gutter = 8,
	fallbackWidth = 0
): number {
	if (!Number.isFinite(anchorX) || !Number.isFinite(viewportWidth)) return gutter;
	const width = Number.isFinite(tooltipWidth) && tooltipWidth > 0 ? tooltipWidth : fallbackWidth;
	const max = Math.max(gutter, viewportWidth - width - gutter);
	return Math.min(max, Math.max(gutter, anchorX - width / 2));
}

/** Vertical drag distance before the precise-seek mode engages. */
export const SEEK_ZOOM_THRESHOLD_PX = 14;
/** Each additional 40 px upward doubles the time precision. */
export const SEEK_ZOOM_STEP_PX = 40;
export const SEEK_ZOOM_MAX = 16;

/** 1x while dragging normally; grows as the pointer is pulled upward. */
export function seekZoomFactorFromDrag(startY: number, currentY: number): number {
	const upward = startY - currentY;
	if (!Number.isFinite(upward) || upward <= SEEK_ZOOM_THRESHOLD_PX) return 1;
	return Math.min(SEEK_ZOOM_MAX, 1 + (upward - SEEK_ZOOM_THRESHOLD_PX) / SEEK_ZOOM_STEP_PX);
}

/** Precise seek: horizontal pointer distance is divided by the current zoom. */
export function seekPercentFromZoomDrag(
	anchorPercent: number,
	startX: number,
	currentX: number,
	bounds: SeekTrackBounds,
	zoom: number
): number {
	const anchor = clampSeekPercent(anchorPercent);
	const travel = bounds.width - SEEK_THUMB_SIZE_PX;
	if (!Number.isFinite(travel) || travel <= 0) return anchor;
	const dx = Number.isFinite(currentX - startX) ? currentX - startX : 0;
	const safeZoom = Number.isFinite(zoom) && zoom > 1 ? zoom : 1;
	return clampSeekPercent(anchor + (dx / travel) * (100 / safeZoom));
}

/** The portion of the track (in 0–100 %) currently magnified around the anchor. */
export function seekZoomRangePercent(
	anchorPercent: number,
	zoom: number
): { start: number; end: number } {
	const anchor = clampSeekPercent(anchorPercent);
	const safeZoom = Number.isFinite(zoom) && zoom > 1 ? zoom : 1;
	const half = 50 / safeZoom;
	return { start: Math.max(0, anchor - half), end: Math.min(100, anchor + half) };
}
