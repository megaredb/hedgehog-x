import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	normalizeShareSeconds,
	parseShareTimeInput,
	resolveShareChapter,
	resolveShareChapterId,
	resolveShareIncludeTimestamp,
	resolveShareScope
} from './shareModal';

const CHAPTERS = [
	{ id: 'ch-1', title: 'Первая', chapterNumber: 1 },
	{ id: 'ch-2', title: 'Вторая', chapterNumber: 2 },
	{ id: 'ch-3', title: 'Третья', chapterNumber: 3 }
];

describe('parseShareTimeInput', () => {
	it('parses minutes and seconds', () => {
		assert.equal(parseShareTimeInput('1:30'), 90);
		assert.equal(parseShareTimeInput(' 2:05 '), 125);
	});

	it('parses plain seconds', () => {
		assert.equal(parseShareTimeInput('90'), 90);
		assert.equal(parseShareTimeInput('0'), 0);
	});

	it('returns zero for empty or unparsable input', () => {
		assert.equal(parseShareTimeInput(''), 0);
		assert.equal(parseShareTimeInput('abc'), 0);
		assert.equal(parseShareTimeInput('  '), 0);
	});

	it('never returns a negative value', () => {
		assert.equal(parseShareTimeInput('-5'), 0);
		assert.equal(parseShareTimeInput('-1:30'), 0);
	});

	it('keeps the permissive legacy parsing for odd formats', () => {
		assert.equal(parseShareTimeInput('1:abc'), 60);
		assert.equal(parseShareTimeInput('1:70'), 130);
		assert.equal(parseShareTimeInput('1:2:3'), 1);
	});
});

describe('resolveShareScope', () => {
	it('prefers an explicit user choice', () => {
		assert.equal(resolveShareScope(CHAPTERS, 'ch-1', 'volume'), 'volume');
		assert.equal(resolveShareScope(CHAPTERS, null, 'chapter'), 'chapter');
	});

	it('defaults to the current chapter when it exists in the list', () => {
		assert.equal(resolveShareScope(CHAPTERS, 'ch-2', null), 'chapter');
	});

	it('defaults to the whole volume for a missing current chapter', () => {
		assert.equal(resolveShareScope(CHAPTERS, 'missing', null), 'volume');
		assert.equal(resolveShareScope(CHAPTERS, null, null), 'volume');
		assert.equal(resolveShareScope([], 'ch-1', null), 'volume');
	});
});

describe('resolveShareChapterId', () => {
	it('uses the user-selected chapter first', () => {
		assert.equal(resolveShareChapterId(CHAPTERS, 'ch-1', 'ch-3'), 'ch-3');
	});

	it('defaults to the current chapter when it exists', () => {
		assert.equal(resolveShareChapterId(CHAPTERS, 'ch-2', null), 'ch-2');
	});

	it('otherwise falls back to the first chapter', () => {
		assert.equal(resolveShareChapterId(CHAPTERS, 'missing', null), 'ch-1');
		assert.equal(resolveShareChapterId(CHAPTERS, null, null), 'ch-1');
		assert.equal(resolveShareChapterId([], null, null), '');
	});
});

describe('resolveShareChapter', () => {
	it('finds the selected chapter by id', () => {
		assert.equal(resolveShareChapter(CHAPTERS, 'ch-2')?.title, 'Вторая');
	});

	it('falls back to the first chapter when the id is unknown', () => {
		assert.equal(resolveShareChapter(CHAPTERS, 'missing')?.id, 'ch-1');
	});

	it('returns null for an empty list', () => {
		assert.equal(resolveShareChapter([], 'ch-1'), null);
	});
});

describe('normalizeShareSeconds', () => {
	it('floors positive values', () => {
		assert.equal(normalizeShareSeconds(12.9), 12);
		assert.equal(normalizeShareSeconds(0), 0);
	});

	it('clamps missing, NaN and negative values to zero', () => {
		assert.equal(normalizeShareSeconds(null), 0);
		assert.equal(normalizeShareSeconds(undefined), 0);
		assert.equal(normalizeShareSeconds(Number.NaN), 0);
		assert.equal(normalizeShareSeconds(-3), 0);
	});
});

describe('resolveShareIncludeTimestamp', () => {
	it('honours an explicit user toggle', () => {
		assert.equal(resolveShareIncludeTimestamp('volume', 30, true), true);
		assert.equal(resolveShareIncludeTimestamp('chapter', 30, false), false);
	});

	it('includes the timestamp by default only for a chapter with a position', () => {
		assert.equal(resolveShareIncludeTimestamp('chapter', 30, null), true);
		assert.equal(resolveShareIncludeTimestamp('chapter', 0, null), false);
		assert.equal(resolveShareIncludeTimestamp('volume', 30, null), false);
	});
});
