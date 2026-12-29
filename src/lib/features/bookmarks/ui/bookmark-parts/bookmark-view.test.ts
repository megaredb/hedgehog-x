import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { EnrichedBookmark } from '$lib/features/client';
import type {
	OfflineChapter,
	OfflineChapterAudioVersion,
	OfflineVolume
} from '$lib/features/offline-db';
import { strings } from '$lib/shared/constants';
import {
	bookmarkClipTarget,
	bookmarkEditTarget,
	chapterLinkPath,
	chapterLinkQuery
} from './bookmark-view';

function chapter(overrides: Partial<OfflineChapter> = {}): OfflineChapter {
	return {
		id: 'ch-1',
		volumeId: 'vol-1',
		chapterNumber: 1,
		title: 'Глава 1',
		audioUrl: '/chapter.mp3',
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
		title: 'Том 1',
		coverUrl: '/cover.jpg',
		likesCount: 0,
		...overrides
	};
}

function version(overrides: Partial<OfflineChapterAudioVersion> = {}): OfflineChapterAudioVersion {
	return {
		id: 'v-1',
		chapterId: 'ch-1',
		versionId: 'alt',
		title: 'Альтернативная озвучка',
		audioUrl: '/alt.mp3',
		durationSeconds: 900,
		chapterStart: 0,
		chapterEnd: 900,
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

describe('bookmark view helpers', () => {
	it('builds chapter links and encodes the query', () => {
		const item = bookmark({
			chapter: chapter({ id: 'ch/1' }),
			volume: volume({ id: 'vol 1' }),
			book: { id: 'book-1', title: 'Книга', coverUrl: '/b.jpg', status: 'ongoing' },
			versionId: 'alt/2'
		});
		assert.equal(chapterLinkPath(item), '/books/book-1/vol 1');
		assert.equal(chapterLinkQuery(item), '?chapter=ch%2F1&version=alt%2F2');
		assert.equal(chapterLinkPath(bookmark()), null);
		assert.equal(chapterLinkPath(bookmark({ chapter: chapter() })), null);
	});

	it('defaults the chapter link version to default', () => {
		const item = bookmark({
			chapter: chapter(),
			volume: volume(),
			book: { id: 'book-1', title: 'Книга', coverUrl: '/b.jpg', status: 'ongoing' }
		});
		assert.equal(chapterLinkQuery(item), '?chapter=ch-1&version=default');
	});

	it('builds a clip target only for chapter bookmarks', () => {
		const chapterItem = bookmark({
			chapter: chapter({ durationSeconds: 600 }),
			version: version({ durationSeconds: 900 }),
			note: 'цитата',
			endTimestampSeconds: 80,
			versionId: 'alt'
		});
		assert.deepEqual(bookmarkClipTarget(chapterItem), {
			bookmarkId: 'bm-1',
			chapterId: 'ch-1',
			versionId: 'alt',
			timestampSeconds: 30,
			endTimestampSeconds: 80,
			durationSeconds: 900,
			note: 'цитата'
		});
		assert.equal(bookmarkClipTarget(bookmark({ broadcastId: 'bc-1', chapter: chapter() })), null);
		assert.equal(bookmarkClipTarget(bookmark()), null);
	});

	it('falls back to chapter duration when the version is missing', () => {
		const target = bookmarkClipTarget(
			bookmark({ chapter: chapter({ durationSeconds: 420 }), note: 'x' })
		);
		assert.equal(target?.durationSeconds, 420);
		assert.equal(target?.versionId, 'default');
		assert.equal(target?.endTimestampSeconds, null);
	});

	it('prefers broadcast, version, chapter, then fallback title for editing', () => {
		const base = bookmark({
			chapter: chapter({ title: 'Глава', audioUrl: '/chapter.mp3', durationSeconds: 600 }),
			volume: volume({ title: 'Том 1' }),
			version: version({ title: 'Альтернативная', audioUrl: '/alt.mp3', durationSeconds: 900 }),
			note: 'цитата'
		});
		assert.deepEqual(bookmarkEditTarget(base), {
			title: 'Альтернативная',
			subtitle: 'Том 1',
			audioUrl: '/alt.mp3',
			durationSeconds: 900,
			initialStart: 30,
			initialEnd: null,
			initialNote: 'цитата'
		});
		assert.equal(bookmarkEditTarget({ ...base, broadcastTitle: 'Эфир' }).title, 'Эфир');
		assert.equal(bookmarkEditTarget({ ...base, version: undefined }).title, 'Глава');
		assert.equal(
			bookmarkEditTarget({ ...base, version: undefined, chapter: undefined }).title,
			strings.bookmarks.chapterFallbackTitle
		);
	});

	it('uses safe editor defaults for missing audio and duration', () => {
		const target = bookmarkEditTarget(
			bookmark({ chapter: chapter({ audioUrl: '', durationSeconds: 0 }) })
		);
		assert.equal(target.audioUrl, null);
		assert.equal(target.durationSeconds, 300);
		assert.equal(target.subtitle, null);
		assert.equal(target.initialNote, '');
	});
});

describe('bookmark edit program context', () => {
	it('passes replay program context into the editor target', () => {
		const context = {
			segmentId: 'seg',
			programStartSeconds: 100,
			programEndSeconds: 170,
			audioStartSeconds: 20,
			audioEndSeconds: 70,
			programDurationSeconds: 500,
			playbackRate: 2,
			chapterTitle: 'Глава 2'
		};
		const target = bookmarkEditTarget(
			bookmark({ broadcastId: 'b1', broadcastTitle: 'Эфир', broadcastItemId: 'item-1' }),
			context
		);
		assert.equal(target.programContext?.chapterTitle, 'Глава 2');
		assert.equal(target.programContext?.programStartSeconds, 100);
	});
});
