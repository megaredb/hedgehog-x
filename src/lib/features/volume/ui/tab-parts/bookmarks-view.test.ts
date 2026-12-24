import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { OfflineBookmark, OfflineChapter } from '$lib/features/offline-db';
import { strings } from '$lib/shared/constants';
import {
	bookmarkAudioVersion,
	bookmarkChapter,
	bookmarkClipTarget,
	bookmarkEditTarget,
	bookmarkHasClip,
	bookmarkPlaybackTarget,
	bookmarkShareTitle,
	bookmarkVersionId,
	filterBookmarks,
	hasNonDefaultVersion,
	sortBookmarks,
	type BookmarkChapterAudioVersion
} from './bookmarks-view';

function makeChapter(overrides: Partial<OfflineChapter> = {}): OfflineChapter {
	return {
		id: 'ch-1',
		volumeId: 'vol-1',
		chapterNumber: 1,
		title: 'Глава 1. Первый снег',
		audioUrl: '/audio/ch-1.mp3',
		durationSeconds: 1200,
		likesCount: 0,
		...overrides
	};
}

function makeBookmark(overrides: Partial<OfflineBookmark> = {}): OfflineBookmark {
	return {
		id: 'bm-1',
		chapterId: 'ch-1',
		timestampSeconds: 42,
		endTimestampSeconds: null,
		note: 'Важная цитата',
		createdAt: 1000,
		...overrides
	};
}

const VERSIONS: BookmarkChapterAudioVersion[] = [
	{
		chapterId: 'ch-1',
		versionId: 'v2',
		title: 'Глава 1 — вторая версия',
		audioUrl: '/audio/ch-1-v2.mp3',
		durationSeconds: 1300
	},
	{
		chapterId: 'ch-2',
		versionId: 'v2',
		title: 'Глава 2 — вторая версия',
		audioUrl: '/audio/ch-2-v2.mp3',
		durationSeconds: 1400
	}
];

function chapterMap(chapters: OfflineChapter[]): Map<string, OfflineChapter> {
	return new Map(chapters.map((chapter) => [chapter.id, chapter]));
}

describe('bookmark version resolution', () => {
	it('defaults a missing version to default and only looks up custom versions', () => {
		assert.equal(bookmarkVersionId({ versionId: undefined }), 'default');
		assert.equal(bookmarkVersionId({ versionId: 'v2' }), 'v2');
		assert.equal(
			bookmarkAudioVersion({ chapterId: 'ch-1', versionId: undefined }, VERSIONS),
			undefined
		);
		assert.equal(
			bookmarkAudioVersion({ chapterId: 'ch-1', versionId: 'default' }, VERSIONS),
			undefined
		);
		assert.equal(
			bookmarkAudioVersion({ chapterId: 'ch-1', versionId: 'v2' }, VERSIONS)?.durationSeconds,
			1300
		);
		assert.equal(bookmarkAudioVersion({ chapterId: 'ch-1', versionId: 'v3' }, VERSIONS), undefined);
		assert.equal(bookmarkAudioVersion({ chapterId: 'ch-9', versionId: 'v2' }, VERSIONS), undefined);
	});

	it('finds the chapter and reports whether multiple versions exist', () => {
		const chapter = makeChapter();
		assert.equal(bookmarkChapter(makeBookmark(), [chapter]), chapter);
		assert.equal(bookmarkChapter(makeBookmark({ chapterId: 'missing' }), [chapter]), undefined);
		assert.equal(hasNonDefaultVersion([]), false);
		assert.equal(hasNonDefaultVersion([{ ...VERSIONS[0], versionId: 'default' }]), false);
		assert.equal(hasNonDefaultVersion(VERSIONS), true);
	});
});

describe('bookmark clip target', () => {
	it('returns null without a chapter and otherwise mirrors the bookmark fields', () => {
		assert.equal(bookmarkClipTarget(makeBookmark(), undefined, undefined), null);
		const chapter = makeChapter();
		assert.deepEqual(bookmarkClipTarget(makeBookmark(), chapter, undefined), {
			bookmarkId: 'bm-1',
			chapterId: 'ch-1',
			versionId: 'default',
			timestampSeconds: 42,
			endTimestampSeconds: null,
			durationSeconds: 1200,
			note: 'Важная цитата'
		});
		assert.deepEqual(
			bookmarkClipTarget(
				makeBookmark({
					versionId: 'v2',
					timestampSeconds: 10,
					endTimestampSeconds: 30,
					note: ''
				}),
				chapter,
				VERSIONS[0]
			),
			{
				bookmarkId: 'bm-1',
				chapterId: 'ch-1',
				versionId: 'v2',
				timestampSeconds: 10,
				endTimestampSeconds: 30,
				durationSeconds: 1300,
				note: ''
			}
		);
	});

	it('only treats an end later than the start as a clip', () => {
		assert.equal(bookmarkHasClip(makeBookmark()), false);
		assert.equal(bookmarkHasClip(makeBookmark({ endTimestampSeconds: 42 })), false);
		assert.equal(bookmarkHasClip(makeBookmark({ endTimestampSeconds: 41 })), false);
		assert.equal(bookmarkHasClip(makeBookmark({ endTimestampSeconds: 43 })), true);
	});
});

describe('bookmark edit target', () => {
	it('prefers the alternative version and passes the bookmark range/note', () => {
		const chapter = makeChapter();
		const target = bookmarkEditTarget(
			makeBookmark({
				versionId: 'v2',
				timestampSeconds: 10,
				endTimestampSeconds: 20,
				note: 'Заметка'
			}),
			[chapter],
			VERSIONS,
			'Том 1'
		);
		assert.deepEqual(target, {
			title: 'Глава 1 — вторая версия',
			subtitle: 'Том 1',
			audioUrl: '/audio/ch-1-v2.mp3',
			durationSeconds: 1300,
			initialStart: 10,
			initialEnd: 20,
			initialNote: 'Заметка'
		});
	});

	it('falls back to the chapter, then to the editor defaults', () => {
		const chapter = makeChapter();
		const withChapter = bookmarkEditTarget(makeBookmark(), [chapter], [], null);
		assert.equal(withChapter.title, chapter.title);
		assert.equal(withChapter.audioUrl, chapter.audioUrl);
		assert.equal(withChapter.durationSeconds, chapter.durationSeconds);
		assert.equal(withChapter.subtitle, null);
		assert.equal(withChapter.initialEnd, null);

		const withoutChapter = bookmarkEditTarget(makeBookmark(), [], [], undefined);
		assert.equal(withoutChapter.title, strings.bookmarks.chapterFallbackTitle);
		assert.equal(withoutChapter.audioUrl, null);
		assert.equal(withoutChapter.durationSeconds, 300);
		assert.equal(withoutChapter.initialNote, 'Важная цитата');
	});
});

describe('bookmark playback target', () => {
	it('resolves the version and forwards the clip boundaries', () => {
		const chapter = makeChapter();
		const target = bookmarkPlaybackTarget(
			makeBookmark({ versionId: 'v2', timestampSeconds: 10, endTimestampSeconds: 20 }),
			[chapter],
			VERSIONS
		);
		assert.equal(target?.chapter, chapter);
		assert.equal(target?.version, VERSIONS[0]);
		assert.equal(target?.versionId, 'v2');
		assert.equal(target?.position, 10);
		assert.equal(target?.clipStart, 10);
		assert.equal(target?.clipEnd, 20);
	});

	it('omits the clip for a reversed range and returns null without a chapter', () => {
		const chapter = makeChapter();
		const target = bookmarkPlaybackTarget(
			makeBookmark({ endTimestampSeconds: 5 }),
			[chapter],
			VERSIONS
		);
		assert.equal(target?.clipStart, null);
		assert.equal(target?.clipEnd, null);
		assert.equal(target?.version, null);
		assert.equal(bookmarkPlaybackTarget(makeBookmark(), [], VERSIONS), null);
	});
});

describe('bookmark filtering and sorting', () => {
	const chapters = [
		makeChapter({ id: 'ch-1', chapterNumber: 2, title: 'Глава 2. Второй вечер' }),
		makeChapter({ id: 'ch-2', chapterNumber: 1, title: 'Глава 1. Первый снег' })
	];
	const bookmarks = [
		makeBookmark({
			id: 'a',
			chapterId: 'ch-1',
			createdAt: 100,
			timestampSeconds: 50,
			note: 'Любимая цитата'
		}),
		makeBookmark({ id: 'b', chapterId: 'ch-2', createdAt: 300, timestampSeconds: 10, note: '' }),
		makeBookmark({
			id: 'c',
			chapterId: 'missing',
			createdAt: 200,
			timestampSeconds: 30,
			note: 'заметка про Второй'
		})
	];
	const map = chapterMap(chapters);

	it('matches the query against the note and the chapter title', () => {
		assert.deepEqual(
			filterBookmarks(bookmarks, map, 'цитата').map((b) => b.id),
			['a']
		);
		assert.deepEqual(
			filterBookmarks(bookmarks, map, 'ПЕРВЫЙ').map((b) => b.id),
			['b']
		);
		assert.deepEqual(
			filterBookmarks(bookmarks, map, '  второй ').map((b) => b.id),
			['a', 'c']
		);
		assert.deepEqual(
			filterBookmarks(bookmarks, map, 'ничего').map((b) => b.id),
			[]
		);
	});

	it('returns a copy for an empty query and when nothing is filtered', () => {
		const all = filterBookmarks(bookmarks, map, '   ');
		assert.deepEqual(
			all.map((b) => b.id),
			['a', 'b', 'c']
		);
		assert.notEqual(all, bookmarks);
	});

	it('sorts by date or by chapter number and timestamp', () => {
		assert.deepEqual(
			sortBookmarks(bookmarks, map, 'new').map((b) => b.id),
			['b', 'c', 'a']
		);
		assert.deepEqual(
			sortBookmarks(bookmarks, map, 'old').map((b) => b.id),
			['a', 'c', 'b']
		);
		assert.deepEqual(
			sortBookmarks(bookmarks, map, 'chapter').map((b) => b.id),
			['c', 'b', 'a']
		);
		assert.deepEqual(
			bookmarks.map((b) => b.id),
			['a', 'b', 'c']
		);
	});

	it('orders equal chapters by timestamp and treats a missing chapter as zero', () => {
		const sameChapter = [
			makeBookmark({ id: 'late', chapterId: 'ch-1', timestampSeconds: 20 }),
			makeBookmark({ id: 'early', chapterId: 'ch-1', timestampSeconds: 10 })
		];
		assert.deepEqual(
			sortBookmarks(sameChapter, map, 'chapter').map((b) => b.id),
			['early', 'late']
		);
	});
});

describe('bookmark share title', () => {
	it('describes copied, public, hidden and absent clips', () => {
		assert.equal(bookmarkShareTitle(true, null), strings.bookmarks.linkCopiedTitle);
		assert.equal(
			bookmarkShareTitle(false, { id: 'clip-1', isPublic: true }),
			strings.bookmarks.copyLinkTitle
		);
		assert.equal(
			bookmarkShareTitle(false, { id: 'clip-1', isPublic: false }),
			strings.bookmarks.activateAndCopyTitle
		);
		assert.equal(bookmarkShareTitle(false, null), strings.bookmarks.shareBookmarkTitle);
	});
});
