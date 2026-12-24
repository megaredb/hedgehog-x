export interface MarqueeMeasurement {
	distance: number;
	overflow: boolean;
}

/** A few pixels of rounding slack should not start an animation. */
export const MARQUEE_OVERFLOW_THRESHOLD = 4;

export function measureMarquee(textWidth: number, viewportWidth: number): MarqueeMeasurement {
	const distance = Math.max(0, Math.round(textWidth - viewportWidth));
	return { distance, overflow: distance > MARQUEE_OVERFLOW_THRESHOLD };
}

/** Keeps the scroll speed readable regardless of the overflow distance. */
export function marqueeDurationSeconds(distance: number): number {
	if (distance <= 0) return 0;
	return Math.min(24, Math.max(6, distance / 30 + 3));
}
