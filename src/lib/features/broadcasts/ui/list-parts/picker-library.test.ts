import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { PickerBook } from '$lib/features/broadcasts/ui/chapter-picker-search';
import {
	buildChapterVersionIndex,
	buildVolumeInfoIndex,
	findPickerChapter,
	sumChapterDurations,
	volumeDurationSeconds
} from '$lib/features/broadcasts/ui/list-parts/picker-library';

const library: PickerBook[] = [
	{
		id: 'book-1',
		title: 'Книга',
		coverUrl: null,
		volumes: [
			{
				id: 'vol-1',
				title: 'Том',
				volumeNumber: 1,
				displayLabel: 'Том 1',
				coverUrl: '/cover.webp',
				chapters: [
					{
						id: 'ch-1',
						title: 'Глава 1',
						chapterNumber: 1,
						durationSeconds: 600,
						versions: [{ versionId: 'v-2', title: 'Вторая', label: 'A', durationSeconds: 650 }]
					},
					{
						id: 'ch-2',
						title: 'Глава 2',
						chapterNumber: 2,
						durationSeconds: 900,
						versions: []
					}
				]
			}
		]
	}
];

describe('picker library helpers', () => {
	it('sums non-negative chapter durations', () => {
		assert.equal(sumChapterDurations([{ durationSeconds: 10 }, { durationSeconds: -5 }]), 10);
		assert.equal(volumeDurationSeconds(library[0].volumes[0]), 1500);
	});

	it('indexes versions per chapter', () => {
		const index = buildChapterVersionIndex(library);
		assert.equal(index.get('ch-1')?.length, 1);
		assert.equal(index.get('ch-1')?.[0].versionId, 'v-2');
		assert.deepEqual(index.get('ch-2'), []);
		assert.equal(index.has('missing'), false);
	});

	it('indexes the shared volume cover and total duration per chapter', () => {
		const index = buildVolumeInfoIndex(library);
		assert.deepEqual(index.get('ch-1'), { coverUrl: '/cover.webp', totalDurationSeconds: 1500 });
		assert.equal(index.get('ch-1'), index.get('ch-2'));
	});

	it('finds a chapter with its book and volume', () => {
		assert.equal(findPickerChapter(library, null), null);
		assert.equal(findPickerChapter(library, 'missing'), null);
		const found = findPickerChapter(library, 'ch-2');
		assert.equal(found?.book.id, 'book-1');
		assert.equal(found?.volume.id, 'vol-1');
		assert.equal(found?.chapter.title, 'Глава 2');
	});
});
