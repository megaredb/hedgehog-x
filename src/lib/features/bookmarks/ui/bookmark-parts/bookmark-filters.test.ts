import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { EnrichedBookmark } from '$lib/features/client';
import type { OfflineBook, OfflineChapter, OfflineVolume } from '$lib/features/offline-db';
import {
	DEFAULT_BOOKMARK_FILTERS,
	bookmarkBookOptions,
	bookmarkHasClip,
	filterBookmarks,
	hasActiveBookmarkFilters,
	paginateItems,
	totalPagesFor
} from './bookmark-filters';

function chapter(overrides: Partial<OfflineChapter> = {}): OfflineChapter {
	return {
		id: 'ch-1',
		volumeId: 'vol-1',
		chapterNumber: 1,
		title: 'Глава 1. Первый снег',
		audioUrl: '/audio/ch-1.mp3',
		durationSeconds: 600,
		likesCount: 0,
		...overrides
	};
}

function volume(overrides: Partial<OfflineVolume> = {}): OfflineVolume {
	return {
		id: 'vol-1',
		bookId: 'book-1',
		volumeNumber: 1,
		sortOrder: 1,
		title: 'Том 1',
		coverUrl: '/cover.jpg',
		likesCount: 0,
		...overrides
	};
}

function book(overrides: Partial<OfflineBook> = {}): OfflineBook {
	return {
		id: 'book-1',
		title: 'Снежная книга',
		coverUrl: '/book.jpg',
		status: 'ongoing',
		...overrides
	};
}

function bookmark(overrides: Partial<EnrichedBookmark> = {}): EnrichedBookmark {
	return {
		id: 'bm-1',
		chapterId: 'ch-1',
		timestampSeconds: 30,
		endTimestampSeconds: null,
		note: '',
		createdAt: 1000,
		hasMultipleVersions: false,
		...overrides
	};
}

describe('bookmark filters', () => {
	it('detects a clip only for a non-empty interval', () => {
		assert.equal(bookmarkHasClip(bookmark()), false);
		assert.equal(bookmarkHasClip(bookmark({ endTimestampSeconds: 30 })), false);
		assert.equal(bookmarkHasClip(bookmark({ endTimestampSeconds: 45 })), true);
	});

	it('collects distinct books sorted by title', () => {
		const options = bookmarkBookOptions([
			bookmark({ book: book({ id: 'b-2', title: 'Яблоко' }) }),
			bookmark({ id: 'bm-2', book: book({ id: 'b-1', title: 'Абрикос' }) }),
			bookmark({ id: 'bm-3', book: book({ id: 'b-2', title: 'Яблоко' }) }),
			bookmark({ id: 'bm-4', book: book({ id: 'b-3', title: '' }) })
		]);
		assert.deepEqual(options, [
			{ id: 'b-1', title: 'Абрикос' },
			{ id: 'b-2', title: 'Яблоко' }
		]);
	});

	it('reports active filters only for non-default values', () => {
		assert.equal(hasActiveBookmarkFilters(DEFAULT_BOOKMARK_FILTERS), false);
		assert.equal(hasActiveBookmarkFilters({ ...DEFAULT_BOOKMARK_FILTERS, query: '   ' }), false);
		assert.equal(hasActiveBookmarkFilters({ ...DEFAULT_BOOKMARK_FILTERS, query: 'ночь' }), true);
		assert.equal(hasActiveBookmarkFilters({ ...DEFAULT_BOOKMARK_FILTERS, bookId: 'b-1' }), true);
		assert.equal(hasActiveBookmarkFilters({ ...DEFAULT_BOOKMARK_FILTERS, kind: 'clips' }), true);
		assert.equal(hasActiveBookmarkFilters({ ...DEFAULT_BOOKMARK_FILTERS, sort: 'old' }), true);
	});

	it('sorts by creation date by default without mutating the source', () => {
		const items = [
			bookmark({ id: 'old', createdAt: 100 }),
			bookmark({ id: 'new', createdAt: 300 }),
			bookmark({ id: 'mid', createdAt: 200 })
		];
		const sorted = filterBookmarks(items, DEFAULT_BOOKMARK_FILTERS);
		assert.deepEqual(
			sorted.map((item) => item.id),
			['new', 'mid', 'old']
		);
		assert.deepEqual(
			items.map((item) => item.id),
			['old', 'new', 'mid']
		);
	});

	it('searches notes, chapter, volume, book and broadcast fields', () => {
		const items = [
			bookmark({ id: 'note', note: 'Мой любимый момент' }),
			bookmark({ id: 'chapter', chapter: chapter({ title: 'Ночной поезд' }) }),
			bookmark({
				id: 'broadcast',
				broadcastId: 'bc-1',
				broadcastTitle: 'Эфир про зиму',
				broadcastBookTitle: 'Снежная книга'
			})
		];
		const find = (query: string) =>
			filterBookmarks(items, { ...DEFAULT_BOOKMARK_FILTERS, query }).map((item) => item.id);
		assert.deepEqual(find('ЛЮБИМЫЙ'), ['note']);
		assert.deepEqual(find('поезд'), ['chapter']);
		assert.deepEqual(find('зиму'), ['broadcast']);
		assert.deepEqual(find('снежная'), ['broadcast']);
		assert.deepEqual(find('нет-совпадений'), []);
	});

	it('filters by kind: chapters, broadcasts, clips and notes', () => {
		const items = [
			bookmark({ id: 'chapter', note: ' ' }),
			bookmark({ id: 'broadcast', broadcastId: 'bc-1', note: ' ' }),
			bookmark({ id: 'clip', endTimestampSeconds: 90, note: ' ' }),
			bookmark({ id: 'note', note: 'цитата' })
		];
		const kind = (value: 'chapters' | 'broadcasts' | 'clips' | 'notes') =>
			filterBookmarks(items, { ...DEFAULT_BOOKMARK_FILTERS, kind: value }).map((item) => item.id);
		assert.deepEqual(kind('chapters'), ['chapter', 'clip', 'note']);
		assert.deepEqual(kind('broadcasts'), ['broadcast']);
		assert.deepEqual(kind('clips'), ['clip']);
		assert.deepEqual(kind('notes'), ['note']);
	});

	it('filters by book id', () => {
		const items = [
			bookmark({ id: 'a', book: book({ id: 'book-1' }) }),
			bookmark({ id: 'b', book: book({ id: 'book-2' }) })
		];
		const result = filterBookmarks(items, { ...DEFAULT_BOOKMARK_FILTERS, bookId: 'book-2' });
		assert.deepEqual(
			result.map((item) => item.id),
			['b']
		);
	});

	it('sorts old first and by book, volume, chapter, timecode', () => {
		const items = [
			bookmark({
				id: 'b2-ch2',
				createdAt: 1,
				book: book({ id: 'b-2', title: 'Бета' }),
				volume: volume({ id: 'v-2', sortOrder: 2 }),
				chapter: chapter({ id: 'ch-2', chapterNumber: 2 }),
				timestampSeconds: 10
			}),
			bookmark({
				id: 'a-v2',
				createdAt: 2,
				book: book({ id: 'b-1', title: 'Альфа' }),
				volume: volume({ id: 'v-2', sortOrder: 2 }),
				chapter: chapter({ id: 'ch-1', chapterNumber: 1 }),
				timestampSeconds: 50
			}),
			bookmark({
				id: 'a-v1',
				createdAt: 3,
				book: book({ id: 'b-1', title: 'Альфа' }),
				volume: volume({ id: 'v-1', sortOrder: 1 }),
				chapter: chapter({ id: 'ch-0', chapterNumber: 1 }),
				timestampSeconds: 99
			})
		];
		assert.deepEqual(
			filterBookmarks(items, { ...DEFAULT_BOOKMARK_FILTERS, sort: 'old' }).map((i) => i.id),
			['b2-ch2', 'a-v2', 'a-v1']
		);
		assert.deepEqual(
			filterBookmarks(items, { ...DEFAULT_BOOKMARK_FILTERS, sort: 'chapter' }).map((i) => i.id),
			['a-v1', 'a-v2', 'b2-ch2']
		);
	});

	it('paginates and counts pages with a floor of one', () => {
		assert.equal(totalPagesFor(0, 10), 1);
		assert.equal(totalPagesFor(10, 10), 1);
		assert.equal(totalPagesFor(11, 10), 2);
		assert.deepEqual(paginateItems([1, 2, 3, 4, 5], 2, 2), [3, 4]);
		assert.deepEqual(paginateItems([1, 2, 3], 0, 2), [1, 2]);
		assert.deepEqual(paginateItems([1, 2, 3], 5, 2), []);
	});
});
