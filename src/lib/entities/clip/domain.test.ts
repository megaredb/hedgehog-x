import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	buildClipShareText,
	buildClipWaveformBars,
	clipSegmentProgress,
	normalizeClipNote,
	resolveClipRangeForBookmark,
	validateClipRange
} from '$lib/entities/clip/domain';

describe('clips/domain', () => {
	it('validates clip range boundaries and clamps to chapter duration', () => {
		const valid = validateClipRange(12.8, 45.2, 600);
		assert.deepEqual(valid, {
			ok: true,
			startSeconds: 12,
			endSeconds: 45,
			durationSeconds: 33
		});

		const clamped = validateClipRange(580, 620, 600);
		assert.deepEqual(clamped, {
			ok: true,
			startSeconds: 580,
			endSeconds: 600,
			durationSeconds: 20
		});

		const tooShort = validateClipRange(10, 13, 600);
		assert.equal(tooShort.ok, false);

		const tooLong = validateClipRange(0, 200, 600);
		assert.equal(tooLong.ok, false);

		const beyondEnd = validateClipRange(700, 720, 600);
		assert.equal(beyondEnd.ok, false);
	});

	it('normalizes clip note with trimming and max length', () => {
		assert.equal(normalizeClipNote('   '), null);
		assert.equal(normalizeClipNote('  Цитата  '), 'Цитата');
		assert.equal(normalizeClipNote('a'.repeat(600))?.length, 500);
	});

	it('computes segment progress strictly within [start, end]', () => {
		assert.deepEqual(clipSegmentProgress(5, 10, 30), { elapsed: 0, duration: 20, percent: 0 });
		assert.deepEqual(clipSegmentProgress(20, 10, 30), { elapsed: 10, duration: 20, percent: 50 });
		assert.deepEqual(clipSegmentProgress(99, 10, 30), { elapsed: 20, duration: 20, percent: 100 });
	});

	it('produces deterministic waveform bars and formatted share text', () => {
		const a = buildClipWaveformBars('abc12345', 24);
		const b = buildClipWaveformBars('abc12345', 24);
		assert.equal(a.length, 24);
		assert.deepEqual(a, b);
		assert.ok(a.every((v) => v >= 0.18 && v <= 1));

		const text = buildClipShareText({
			bookTitle: 'Повелитель',
			volumeLabel: 'Том 1',
			chapterTitle: 'Глава 1',
			startSeconds: 65,
			endSeconds: 110,
			note: 'Сильный момент',
			url: 'https://hedgehog-inc.one/bookmarks/abc12345'
		});
		assert.match(text, /Повелитель · Том 1 · Глава 1/);
		assert.match(text, /1:05 – 1:50/);
		assert.match(text, /«Сильный момент»/);
	});

	it('mirrors share defaults when a bookmark has no explicit end', () => {
		assert.deepEqual(resolveClipRangeForBookmark({ timestampSeconds: 10, durationSeconds: 300 }), {
			startSeconds: 10,
			endSeconds: 40
		});
		assert.deepEqual(
			resolveClipRangeForBookmark({
				timestampSeconds: 10,
				endTimestampSeconds: 25,
				durationSeconds: 300
			}),
			{ startSeconds: 10, endSeconds: 25 }
		);
		assert.deepEqual(
			resolveClipRangeForBookmark({
				timestampSeconds: 10,
				endTimestampSeconds: 500,
				durationSeconds: 1000
			}),
			{ startSeconds: 10, endSeconds: 190 }
		);
		assert.deepEqual(resolveClipRangeForBookmark({ timestampSeconds: 100, durationSeconds: 110 }), {
			startSeconds: 100,
			endSeconds: 110
		});
	});
});
