import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	normalizePickerText,
	searchPickerChapters,
	type PickerBook
} from '$lib/features/broadcasts/ui/chapter-picker-search';

const library: PickerBook[] = [
	{
		id: 'book-1',
		title: 'Повелитель',
		coverUrl: null,
		volumes: [
			{
				id: 'vol-1',
				title: 'Король-нежить',
				volumeNumber: 1,
				displayLabel: 'Том 1',
				badgeLabel: null,
				chapters: [
					{
						id: 'ch-1',
						title: 'Пробуждение',
						chapterNumber: 1,
						durationSeconds: 1200,
						versions: [],
						published: true
					},
					{
						id: 'ch-2',
						title: 'Ёжик в тумане',
						chapterNumber: 2,
						durationSeconds: 1800,
						versions: [],
						published: false
					}
				]
			},
			{
				id: 'vol-2',
				title: 'Тень над Эриданом',
				volumeNumber: 2,
				displayLabel: null,
				chapters: [
					{
						id: 'ch-3',
						title: 'Второй приход',
						chapterNumber: 2,
						durationSeconds: 2400,
						versions: []
					}
				]
			}
		]
	},
	{
		id: 'book-2',
		title: 'Магистр',
		coverUrl: null,
		volumes: [
			{
				id: 'vol-3',
				title: 'Первый том',
				volumeNumber: null,
				displayLabel: null,
				chapters: [
					{
						id: 'ch-4',
						title: 'Начало пути',
						chapterNumber: 1,
						durationSeconds: 600,
						versions: []
					}
				]
			}
		]
	}
];

describe('chapter picker search', () => {
	it('normalizes case, whitespace and ё/е', () => {
		assert.equal(normalizePickerText('  ЁЖИК   В ТУМАНЕ '), 'ежик в тумане');
	});

	it('returns nothing for an empty query', () => {
		assert.deepEqual(searchPickerChapters(library, '   '), { matches: [], total: 0 });
	});

	it('finds chapters by title across books and includes hidden admin chapters', () => {
		const result = searchPickerChapters(library, 'ежик');
		assert.equal(result.total, 1);
		assert.equal(result.matches[0].chapter.id, 'ch-2');
		assert.equal(result.matches[0].chapter.published, false);
		assert.equal(result.matches[0].volume.id, 'vol-1');
		assert.equal(result.matches[0].book.id, 'book-1');
	});

	it('matches book, volume title, volume label and chapter number tokens together', () => {
		assert.deepEqual(
			searchPickerChapters(library, 'повелитель том 1').matches.map((item) => item.chapter.id),
			['ch-1', 'ch-2']
		);
		assert.deepEqual(
			searchPickerChapters(library, 'король нежить').matches.map((item) => item.chapter.id),
			['ch-1', 'ch-2']
		);
		assert.deepEqual(
			searchPickerChapters(library, 'глава 2').matches.map((item) => item.chapter.id),
			['ch-2', 'ch-3']
		);
		assert.deepEqual(
			searchPickerChapters(library, 'магистр 1').matches.map((item) => item.chapter.id),
			['ch-4']
		);
		assert.deepEqual(
			searchPickerChapters(library, 'том 2 тень').matches.map((item) => item.chapter.id),
			['ch-3']
		);
	});

	it('applies the display limit but reports the full match count', () => {
		const result = searchPickerChapters(library, 'повелитель', 1);
		assert.equal(result.matches.length, 1);
		assert.equal(result.total, 3);
	});
});
