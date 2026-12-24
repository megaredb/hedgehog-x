import assert from 'node:assert/strict';
import test from 'node:test';
import {
	illustrationChapterIds,
	illustrationUnlockSeconds,
	isIllustrationChapterLocked,
	isIllustrationTimingLocked,
	type ChapterIllustrationTiming,
	type ChapterProgressSnapshot
} from '$lib/entities/volume/illustration-lock';

const timings: ChapterIllustrationTiming[] = [
	{ chapterId: 'ch-1', illustrationId: 'ill-1', showAtSeconds: 0 },
	{ chapterId: 'ch-1', illustrationId: 'ill-2', showAtSeconds: 30 },
	{ chapterId: 'ch-2', illustrationId: 'ill-3', showAtSeconds: 10 }
];

test('returns all chapters that own an illustration', () => {
	assert.deepEqual(illustrationChapterIds('ill-1', timings), ['ch-1']);
	assert.deepEqual(illustrationChapterIds('missing', timings), []);
});

test('locks chapter illustrations until a related chapter is played', () => {
	assert.equal(isIllustrationChapterLocked('ill-1', timings, new Set()), true);
	assert.equal(isIllustrationChapterLocked('ill-1', timings, new Set(['ch-1'])), false);
	assert.equal(isIllustrationChapterLocked('ill-3', timings, new Set(['ch-1'])), true);
});

test('does not lock volume-level illustrations without chapter timing', () => {
	assert.equal(isIllustrationChapterLocked('volume-art', timings, new Set()), false);
	assert.equal(isIllustrationTimingLocked('volume-art', timings, new Map()), false);
	assert.equal(illustrationUnlockSeconds('volume-art', timings), null);
});

test('unlocks timed illustrations once progress reaches showAtSeconds or chapter completes', () => {
	const beforeTiming = new Map<string, ChapterProgressSnapshot>([
		['ch-1', { progressSeconds: 15, isCompleted: false }]
	]);
	assert.equal(isIllustrationTimingLocked('ill-1', timings, beforeTiming), false);
	assert.equal(isIllustrationTimingLocked('ill-2', timings, beforeTiming), true);
	assert.equal(isIllustrationTimingLocked('ill-3', timings, beforeTiming), true);

	const atTiming = new Map<string, ChapterProgressSnapshot>([
		['ch-1', { progressSeconds: 30, isCompleted: false }]
	]);
	assert.equal(isIllustrationTimingLocked('ill-2', timings, atTiming), false);

	const completed = new Map<string, ChapterProgressSnapshot>([
		['ch-2', { progressSeconds: 0, isCompleted: true }]
	]);
	assert.equal(isIllustrationTimingLocked('ill-3', timings, completed), false);
	assert.equal(illustrationUnlockSeconds('ill-2', timings), 30);
});
