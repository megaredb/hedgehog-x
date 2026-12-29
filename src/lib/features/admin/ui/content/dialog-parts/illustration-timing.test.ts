import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AdminChapterOption } from '$lib/features/admin/ui/content/types';
import {
	addIllustrationTimingRow,
	buildIllustrationTimingRows,
	chapterTimingDuration,
	clampTimingSliderSeconds,
	normalizeIllustrationTimingSeconds,
	removeIllustrationTimingRow,
	serializeIllustrationTimings,
	setIllustrationTimingChapter,
	setIllustrationTimingSeconds,
	timingDurationForChapter,
	usedTimingChapterIds
} from './illustration-timing';

function chapter(id: string, durationSeconds: number): AdminChapterOption {
	return { id, chapterNumber: 1, title: id, durationSeconds, parentChapterId: null };
}

const CHAPTERS = [chapter('ch-1', 320.9), chapter('ch-2', 0), chapter('ch-3', 500)];
const ROWS = [
	{ chapterId: 'ch-1', seconds: '320.9' },
	{ chapterId: 'ch-3', seconds: '-12' }
];

describe('illustration timing rows', () => {
	it('keeps only timings for chapters that exist in the volume', () => {
		const rows = buildIllustrationTimingRows(
			[
				{ chapterId: 'ch-2', showAtSeconds: 0 },
				{ chapterId: 'missing', showAtSeconds: 99 },
				{ chapterId: 'ch-1', showAtSeconds: 42.5 }
			],
			CHAPTERS
		);
		assert.deepEqual(rows, [
			{ chapterId: 'ch-2', seconds: '0' },
			{ chapterId: 'ch-1', seconds: '42.5' }
		]);
	});

	it('normalizes seconds for the payload and slider', () => {
		assert.equal(normalizeIllustrationTimingSeconds('320.9'), 320);
		assert.equal(normalizeIllustrationTimingSeconds('-12'), 0);
		assert.equal(normalizeIllustrationTimingSeconds('abc'), 0);
		assert.equal(normalizeIllustrationTimingSeconds(undefined), 0);
		assert.equal(normalizeIllustrationTimingSeconds(12.7), 12);
	});

	it('clamps a chapter duration to at least one second', () => {
		assert.equal(chapterTimingDuration(chapter('x', 320.9)), 320);
		assert.equal(chapterTimingDuration(chapter('x', 0)), 1);
		assert.equal(chapterTimingDuration(undefined), 1);
		assert.equal(timingDurationForChapter(CHAPTERS, 'ch-1'), 320);
		assert.equal(timingDurationForChapter(CHAPTERS, 'unknown'), 1);
	});

	it('caps the slider value but keeps the raw text in the input', () => {
		assert.equal(clampTimingSliderSeconds('900', 320), 320);
		assert.equal(clampTimingSliderSeconds('-5', 320), 0);
		assert.equal(clampTimingSliderSeconds('12.9', 320), 12);
	});

	it('serializes only valid chapters with non-negative integer seconds', () => {
		const json = serializeIllustrationTimings(
			[
				{ chapterId: 'ch-1', seconds: '320.9' },
				{ chapterId: '', seconds: '10' },
				{ chapterId: 'missing', seconds: '10' },
				{ chapterId: 'ch-3', seconds: '-5' }
			],
			CHAPTERS
		);
		assert.equal(
			json,
			'[{"chapterId":"ch-1","showAtSeconds":320},{"chapterId":"ch-3","showAtSeconds":0}]'
		);
	});

	it('marks chapters used by other rows only', () => {
		assert.deepEqual([...usedTimingChapterIds(ROWS, ROWS[0])], ['ch-3']);
		assert.deepEqual([...usedTimingChapterIds(ROWS)], ['ch-1', 'ch-3']);
	});

	it('adds the first free chapter and reports when none are left', () => {
		const added = addIllustrationTimingRow(ROWS, CHAPTERS);
		assert.deepEqual(added, [...ROWS, { chapterId: 'ch-2', seconds: '0' }]);
		assert.equal(addIllustrationTimingRow(added ?? [], CHAPTERS), null);
		assert.equal(addIllustrationTimingRow([], CHAPTERS)?.length, 1);
	});

	it('updates rows immutably', () => {
		const removed = removeIllustrationTimingRow(ROWS, 0);
		assert.deepEqual(removed, [ROWS[1]]);
		assert.equal(ROWS.length, 2);

		const renamed = setIllustrationTimingChapter(ROWS, 0, 'ch-2');
		assert.equal(renamed[0].chapterId, 'ch-2');
		assert.equal(ROWS[0].chapterId, 'ch-1');
		assert.equal(renamed[1], ROWS[1]);

		const timed = setIllustrationTimingSeconds(ROWS, 1, '15');
		assert.equal(timed[1].seconds, '15');
		assert.equal(ROWS[1].seconds, '-12');
		assert.equal(timed[0], ROWS[0]);
	});
});
