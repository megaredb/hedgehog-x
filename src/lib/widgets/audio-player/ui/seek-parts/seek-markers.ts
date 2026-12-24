/**
 * Shared marker model for the audio seek slider and the broadcast program scale.
 * The slider works in percents; the broadcast bar converts its program seconds to
 * the same tone palette, so both tracks stay visually consistent.
 */
export type SeekMarkerKind = 'bookmark' | 'illustration' | 'moment';

export interface SeekMarker {
	id: string;
	percent: number;
	endPercent?: number;
	note?: string;
	kind?: SeekMarkerKind;
}

/** Tone of the tick drawn on the track. */
export function seekMarkerToneClass(kind: SeekMarkerKind | undefined): string {
	if (kind === 'moment') return 'bg-success-500';
	if (kind === 'illustration') return 'bg-violet-500';
	return 'bg-warning-500';
}

/** Tone of the dot shown next to a marker description in the tooltip. */
export function seekMarkerDotClass(kind: SeekMarkerKind | undefined): string {
	if (kind === 'moment') return 'bg-success-400';
	if (kind === 'illustration') return 'bg-violet-400';
	return 'bg-warning-400';
}

/** Marker under the pointer, with a 1 % hit slop on both edges of a range. */
export function seekMarkerAtPercent(
	markers: readonly SeekMarker[],
	percent: number
): SeekMarker | null {
	return (
		markers.find((marker) => {
			const end = marker.endPercent ?? marker.percent;
			return percent >= marker.percent - 1 && percent <= end + 1;
		}) ?? null
	);
}

/** Width of a range marker in percent points, clamped to the visible track. */
export function seekMarkerSpanPercent(startPercent: number, endPercent: number): number {
	if (!Number.isFinite(startPercent) || !Number.isFinite(endPercent)) return 0;
	return Math.max(0, Math.min(100, endPercent - startPercent));
}
