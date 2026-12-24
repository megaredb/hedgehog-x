import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { enrichChapterEntriesFromRows } from '$lib/features/client/bookmarksEnrichment';
import type {
	OfflineBook,
	OfflineChapter,
	OfflineChapterAudioVersion,
	OfflineVolume
} from '$lib/features/offline-db';

const books = [
	{ id: 'b1', title: 'Book 1' } as OfflineBook,
	{ id: 'b2', title: 'Book 2' } as OfflineBook
];
const volumes = [
	{ id: 'v1', bookId: 'b1', title: 'Volume 1' } as OfflineVolume,
	{ id: 'v2', bookId: 'b2', title: 'Volume 2' } as OfflineVolume
];
const chapters = [
	{ id: 'c1', volumeId: 'v1', title: 'Chapter 1' } as OfflineChapter,
	{ id: 'c2', volumeId: 'v1', title: 'Chapter 2' } as OfflineChapter,
	{ id: 'c3', volumeId: 'v2', title: 'Chapter 3' } as OfflineChapter
];
const versions = [
	{
		id: 'ver-default',
		chapterId: 'c1',
		versionId: 'default',
		title: 'Default'
	} as OfflineChapterAudioVersion,
	{ id: 'ver-alt', chapterId: 'c2', versionId: 'alt', title: 'Alt' } as OfflineChapterAudioVersion
];

describe('enrichChapterEntriesFromRows', () => {
	it('keeps entry order and resolves chapter, volume, book, version and alternative versions', () => {
		const entries = [
			{ id: 'second', chapterId: 'c2', versionId: 'alt' },
			{ id: 'first', chapterId: 'c1', versionId: 'default' },
			{ id: 'other', chapterId: 'c3', versionId: 'default' },
			{ id: 'missing', chapterId: 'c-missing', versionId: 'default' }
		];
		const enriched = enrichChapterEntriesFromRows(entries, {
			versions,
			chapters,
			volumes,
			books
		});

		assert.deepEqual(
			enriched.map((item) => item.id),
			['second', 'first', 'other', 'missing']
		);

		const second = enriched[0];
		assert.equal(second.chapter?.id, 'c2');
		assert.equal(second.volume?.id, 'v1');
		assert.equal(second.book?.id, 'b1');
		assert.equal(second.version?.versionId, 'alt');
		assert.equal(second.hasMultipleVersions, true);

		const first = enriched[1];
		assert.equal(first.version?.versionId, 'default');
		assert.equal(first.hasMultipleVersions, true);

		const other = enriched[2];
		assert.equal(other.book?.id, 'b2');
		assert.equal(other.hasMultipleVersions, false);

		const missing = enriched[3];
		assert.equal(missing.chapter, undefined);
		assert.equal(missing.volume, undefined);
		assert.equal(missing.book, undefined);
		assert.equal(missing.version, undefined);
		assert.equal(missing.hasMultipleVersions, false);
	});
});
