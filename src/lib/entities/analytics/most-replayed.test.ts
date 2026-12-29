import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	addListeningSegmentToBucketWeights,
	buildMostReplayedWavePaths,
	isMostReplayedPeak,
	mostReplayedBucketAtPercent,
	normalizeListenSegments,
	normalizeMostReplayedScores
} from '$lib/entities/analytics/most-replayed';

describe('Most Replayed buckets', () => {
	it('splits a weighted segment across equal duration buckets', () => {
		const weights = Array.from({ length: 100 }, () => 0);
		assert.equal(
			addListeningSegmentToBucketWeights(weights, 100, {
				startSeconds: 0,
				endSeconds: 25,
				weight: 2
			}),
			true
		);
		assert.equal(weights[0], 2);
		assert.equal(weights[24], 2);
		assert.equal(weights[25], 0);
		assert.equal(
			weights.reduce((sum, value) => sum + value, 0),
			50
		);
	});

	it('weights overlaps at bucket boundaries by their exact duration', () => {
		const weights = Array.from({ length: 100 }, () => 0);
		addListeningSegmentToBucketWeights(weights, 100, {
			startSeconds: 0.5,
			endSeconds: 1.5,
			weight: 1
		});
		assert.equal(weights[0], 0.5);
		assert.equal(weights[1], 0.5);
	});

	it('normalizes weights to 0..1 with the main peak at 1 and minimum at 0', () => {
		const weights = Array.from({ length: 100 }, () => 0);
		weights[10] = 10;
		weights[20] = 30;
		weights[30] = 20;
		const scores = normalizeMostReplayedScores(weights);
		assert.equal(scores.length, 100);
		assert.equal(scores[20], 1);
		assert.equal(scores[10], 0.3333);
		assert.equal(scores[30], 0.6667);
		assert.equal(scores[0], 0);
		assert.equal(Math.min(...scores), 0);
		assert.equal(Math.max(...scores), 1);
	});

	it('returns zeroes for missing/flat data instead of a fake peak', () => {
		assert.deepEqual(
			normalizeMostReplayedScores(Array.from({ length: 100 }, () => 0)),
			Array.from({ length: 100 }, () => 0)
		);
		assert.deepEqual(
			normalizeMostReplayedScores(Array.from({ length: 100 }, () => 4)),
			Array.from({ length: 100 }, () => 0)
		);
	});

	it('validates/clamps raw ranges and accepts weighted segments', () => {
		const parsed = normalizeListenSegments([
			{ startSeconds: -5, endSeconds: 2, weight: 100 },
			{ startSeconds: 5, endSeconds: 1, weight: 2 },
			{ startSeconds: 2, endSeconds: 4, weight: 0 },
			null
		]);
		assert.deepEqual(parsed, [
			{ startSeconds: 0, endSeconds: 2, weight: 4 },
			{ startSeconds: 2, endSeconds: 4, weight: 1 }
		]);
	});

	it('maps hover percent to bucket and applies 0.85 peak threshold', () => {
		assert.equal(mostReplayedBucketAtPercent(0), 0);
		assert.equal(mostReplayedBucketAtPercent(84.9), 84);
		assert.equal(mostReplayedBucketAtPercent(100), 99);
		assert.equal(isMostReplayedPeak(0.85), true);
		assert.equal(isMostReplayedPeak(0.8499), false);
	});

	it('builds a smooth cubic wave path closed to the baseline', () => {
		const scores = Array.from({ length: 100 }, (_, index) =>
			index === 50 ? 1 : Math.abs(Math.sin(index / 8)) * 0.2
		);
		const { line, fill } = buildMostReplayedWavePaths(scores);
		assert.match(line, /^M /);
		assert.equal((line.match(/ C /g) ?? []).length, 99);
		assert.equal(/\bL\b/.test(line), false);
		assert.equal(/\bL\b/.test(fill), false);
		assert.match(fill, /^M 0 100 C /);
		assert.match(fill, / 1000 100 Z$/);
		assert.ok(fill.includes(' C '));
	});
});
