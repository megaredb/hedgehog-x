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

/** Converts a pointer X coordinate into a 0–100 seek value. */
export function seekPercentFromClientX(clientX: number, bounds: SeekTrackBounds): number {
	const travel = bounds.width - SEEK_THUMB_SIZE_PX;
	if (!Number.isFinite(travel) || travel <= 0 || !Number.isFinite(clientX)) return 0;
	const offset = clientX - bounds.left - SEEK_THUMB_INSET_PX;
	return Math.max(0, Math.min(100, (offset / travel) * 100));
}

/** Converts a 0–100 seek value into an X offset (px) from the track's left edge. */
export function seekOffsetPx(percent: number, width: number): number {
	const safePercent = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
	const travel = Math.max(0, width - SEEK_THUMB_SIZE_PX);
	return SEEK_THUMB_INSET_PX + (safePercent / 100) * travel;
}

/** CSS `left` for the thumb or a marker, computed with the same linear travel. */
export function seekLeftStyle(percent: number): string {
	const safePercent = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
	return `calc(${SEEK_THUMB_INSET_PX}px + (100% - ${SEEK_THUMB_SIZE_PX}px) * ${safePercent / 100})`;
}
