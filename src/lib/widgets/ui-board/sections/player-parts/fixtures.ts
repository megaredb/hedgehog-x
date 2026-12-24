import { MOST_REPLAYED_BUCKET_COUNT } from '$lib/entities/analytics';

/** Форма marker-пропса AudioSeekSlider (bookmark / illustration / moment). */
export interface SeekMarker {
	id: string;
	percent: number;
	endPercent?: number;
	note?: string;
	kind?: 'bookmark' | 'illustration' | 'moment';
}

export const BOOKMARK_MARKER: SeekMarker = {
	id: 'bookmark-1',
	percent: 14,
	note: 'Закладка: «Начало главы»',
	kind: 'bookmark'
};

export const ILLUSTRATION_MARKER: SeekMarker = {
	id: 'illustration-1',
	percent: 31,
	endPercent: 47,
	note: 'Иллюстрация: «Карта острова»',
	kind: 'illustration'
};

export const MOMENT_MARKER: SeekMarker = {
	id: 'moment-1',
	percent: 73,
	note: 'Момент: «Кульминация»',
	kind: 'moment'
};

export const DEMO_MARKERS: SeekMarker[] = [BOOKMARK_MARKER, ILLUSTRATION_MARKER, MOMENT_MARKER];

interface WavePeak {
	bucket: number;
	score: number;
	spread: number;
}

/**
 * Стендовые 100 корзин в формате normalizeMostReplayedScores: значения 0..1,
 * пики >= MOST_REPLAYED_PEAK_SCORE (0.85), чтобы isMostReplayedPeak их подсвечивал.
 * Это не данные из БД — только форма реального пропса MostReplayedWave/AudioSeekSlider.
 */
export function buildMostReplayedBuckets(peaks: readonly WavePeak[], floor = 0.05): number[] {
	return Array.from({ length: MOST_REPLAYED_BUCKET_COUNT }, (_, bucket) => {
		let score = floor;
		for (const peak of peaks) {
			const distance = (bucket - peak.bucket) / peak.spread;
			const bump = floor + (peak.score - floor) * Math.exp(-0.5 * distance * distance);
			score = Math.max(score, bump);
		}
		return Math.round(Math.min(1, score) * 10000) / 10000;
	});
}

export const MOST_REPLAYED_TWO_PEAKS = buildMostReplayedBuckets([
	{ bucket: 34, score: 0.97, spread: 6 },
	{ bucket: 71, score: 0.89, spread: 5 }
]);

export const MOST_REPLAYED_FOUR_PEAKS = buildMostReplayedBuckets(
	[
		{ bucket: 12, score: 0.91, spread: 4 },
		{ bucket: 38, score: 0.87, spread: 5 },
		{ bucket: 61, score: 0.99, spread: 7 },
		{ bucket: 88, score: 0.92, spread: 4 }
	],
	0.08
);

export const MOST_REPLAYED_SINGLE_PEAK = buildMostReplayedBuckets(
	[{ bucket: 50, score: 0.95, spread: 9 }],
	0.02
);

export const MOST_REPLAYED_FLAT = Array.from({ length: MOST_REPLAYED_BUCKET_COUNT }, () => 0);
