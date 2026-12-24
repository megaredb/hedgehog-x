export const MOST_REPLAYED_BUCKET_COUNT = 100;
export const MOST_REPLAYED_MIN_SESSIONS = 5;
export const MOST_REPLAYED_PEAK_SCORE = 0.85;
export const MAX_LISTEN_SEGMENTS = 500;

export interface ListeningSegment {
	startSeconds: number;
	endSeconds: number;
	weight: number;
}

const MAX_SEGMENT_SECONDS = 24 * 60 * 60;

export function normalizeListenSegments(input: unknown): ListeningSegment[] {
	if (!Array.isArray(input)) return [];
	const result: ListeningSegment[] = [];
	for (const raw of input) {
		if (result.length >= MAX_LISTEN_SEGMENTS) break;
		if (!raw || typeof raw !== 'object') continue;
		const row = raw as Record<string, unknown>;
		const start = Number(row.startSeconds);
		const end = Number(row.endSeconds);
		if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
		const clampedStart = Math.max(0, Math.min(MAX_SEGMENT_SECONDS, start));
		const clampedEnd = Math.max(0, Math.min(MAX_SEGMENT_SECONDS, end));
		if (clampedEnd - clampedStart < 0.05) continue;
		const rawWeight = Number(row.weight);
		const weight = Number.isFinite(rawWeight)
			? Math.min(4, Math.max(1, Math.round(rawWeight * 100) / 100))
			: 1;
		result.push({
			startSeconds: Math.round(clampedStart * 1000) / 1000,
			endSeconds: Math.round(clampedEnd * 1000) / 1000,
			weight
		});
	}
	return result;
}

export function addListeningSegmentToBucketWeights(
	weights: number[],
	durationSeconds: number,
	segment: ListeningSegment
): boolean {
	const duration = Number(durationSeconds);
	if (!Number.isFinite(duration) || duration <= 0) return false;
	const start = Math.max(0, Math.min(duration, segment.startSeconds));
	const end = Math.max(0, Math.min(duration, segment.endSeconds));
	if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return false;
	const firstBucket = Math.min(99, Math.floor((start / duration) * 100));
	const lastBucket = Math.min(99, Math.max(firstBucket, Math.ceil((end / duration) * 100) - 1));
	let added = false;
	for (let bucket = firstBucket; bucket <= lastBucket; bucket++) {
		const bucketStart = (bucket / 100) * duration;
		const bucketEnd = ((bucket + 1) / 100) * duration;
		const overlap = Math.min(end, bucketEnd) - Math.max(start, bucketStart);
		if (overlap > 0) {
			weights[bucket] += overlap * segment.weight;
			added = true;
		}
	}
	return added;
}

export function normalizeMostReplayedScores(weights: readonly number[]): number[] {
	if (weights.length !== MOST_REPLAYED_BUCKET_COUNT) {
		return Array.from({ length: MOST_REPLAYED_BUCKET_COUNT }, () => 0);
	}
	const safe = weights.map((value) => (Number.isFinite(value) && value > 0 ? value : 0));
	const max = Math.max(...safe);
	const min = Math.min(...safe);
	if (max <= 0 || max - min <= 1e-9) {
		return Array.from({ length: MOST_REPLAYED_BUCKET_COUNT }, () => 0);
	}
	return safe.map((value) => Math.round(((value - min) / (max - min)) * 10000) / 10000);
}

export function mostReplayedBucketAtPercent(percent: number): number {
	if (!Number.isFinite(percent)) return 0;
	const clamped = Math.max(0, Math.min(100, percent));
	return Math.min(MOST_REPLAYED_BUCKET_COUNT - 1, Math.floor(clamped));
}

export function isMostReplayedPeak(score: number): boolean {
	return Number.isFinite(score) && score >= MOST_REPLAYED_PEAK_SCORE;
}

export interface MostReplayedWavePaths {
	line: string;
	fill: string;
}

function formatPathNumber(value: number): string {
	return (Math.round(value * 100) / 100).toString();
}

export function buildMostReplayedWavePaths(scores: readonly number[]): MostReplayedWavePaths {
	const count = scores.length;
	if (count < 2) return { line: '', fill: '' };
	const points = scores.map((score, index) => ({
		x: (index / (count - 1)) * 1000,
		y: 100 - Math.max(0, Math.min(1, Number.isFinite(score) ? score : 0)) * 100
	}));
	const curves: string[] = [];
	for (let i = 0; i < count - 1; i++) {
		const p0 = points[Math.max(0, i - 1)];
		const p1 = points[i];
		const p2 = points[i + 1];
		const p3 = points[Math.min(count - 1, i + 2)];
		const c1x = p1.x + (p2.x - p0.x) / 6;
		const c1y = p1.y + (p2.y - p0.y) / 6;
		const c2x = p2.x - (p3.x - p1.x) / 6;
		const c2y = p2.y - (p3.y - p1.y) / 6;
		curves.push(
			'C ' +
				formatPathNumber(c1x) +
				' ' +
				formatPathNumber(c1y) +
				' ' +
				formatPathNumber(c2x) +
				' ' +
				formatPathNumber(c2y) +
				' ' +
				formatPathNumber(p2.x) +
				' ' +
				formatPathNumber(p2.y)
		);
	}
	const first = points[0];
	const last = points[count - 1];
	const line =
		'M ' + formatPathNumber(first.x) + ' ' + formatPathNumber(first.y) + ' ' + curves.join(' ');
	const fill = [
		'M 0 100',
		'C 0 100 ' +
			formatPathNumber(first.x) +
			' ' +
			formatPathNumber(first.y) +
			' ' +
			formatPathNumber(first.x) +
			' ' +
			formatPathNumber(first.y),
		...curves,
		'C ' + formatPathNumber(last.x) + ' 100 1000 100 1000 100',
		'Z'
	].join(' ');
	return { line, fill };
}
