import { parseTimecode } from '$lib/shared/lib/utils';

/** Clamps seconds to the allowed range and rounds to a whole second. */
export function clampTimecodeSeconds(seconds: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, Math.round(seconds)));
}

/** Parses raw timecode text and clamps it to the bounds; null when the text is invalid. */
export function parseTimecodeSeconds(raw: string, min: number, max: number): number | null {
	const parsed = parseTimecode(raw);
	if (parsed === null) return null;
	return clampTimecodeSeconds(parsed, min, max);
}

/** Steps the current value without exceeding the bounds. */
export function nudgeTimecodeSeconds(
	value: number,
	delta: number,
	min: number,
	max: number
): number {
	return clampTimecodeSeconds(value + delta, min, max);
}
