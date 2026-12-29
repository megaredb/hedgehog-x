import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { OfflineChapter, OfflineProgress } from '$lib/features/offline-db';
import {
	buildChapterDisplayOrder,
	buildLikedChapterIds,
	buildProgressMap,
	buildSelectedVersionTracks,
	buildVersionLikeCountMap,
	buildVersionTrackMap,
	chapterPartIndex,
	resolveChapterLikeCount,
	resolveChapterStartTime,
	resolvePlaybackDuration,
	seekRatio,
	type ChapterAudioVersion
} from './chapter-list';

function chapter(id: string, extra: Partial<OfflineChapter> = {}): OfflineChapter {
	return {
		id,
		volumeId: 'vol-1',
		chapterNumber: 1,
		title: `Глава ${id}`,
		audioUrl: `/audio/${id}.mp3`,
		durationSeconds: 60,
		likesCount: 0,
		...extra
	};
}

function version(
	chapterId: string,
	versionId = 'anna',
	extra: Partial<ChapterAudioVersion> = {}
): ChapterAudioVersion {
	return {
		id: `${chapterId}-${versionId}`,
		chapterId,
		versionId,
		title: `${chapterId} — ${versionId}`,
		audioUrl: `/audio/${chapterId}-${versionId}.mp3`,
		durationSeconds: 70,
		chapterStart: 0,
		chapterEnd: 70,
		...extra
	};
}

function progress(chapterId: string, extra: Partial<OfflineProgress> = {}): OfflineProgress {
	return {
		chapterId,
		progressSeconds: 10,
		isCompleted: false,
		updatedAt: 100,
		...extra
	};
}

describe('buildChapterDisplayOrder', () => {
	it('places roots first and their children right after, sorted by part order', () => {
		const chapters = [
			chapter('root', { chapterNumber: 1 }),
			chapter('child-b', { parentChapterId: 'root', chapterNumber: 3, partOrder: 2 }),
			chapter('child-a', { parentChapterId: 'root', chapterNumber: 2, partOrder: 1 }),
			chapter('next', { chapterNumber: 4 })
		];
		const { displayChapters, childrenByParent } = buildChapterDisplayOrder(chapters);
		assert.deepEqual(
			displayChapters.map((item) => item.id),
			['root', 'child-a', 'child-b', 'next']
		);
		assert.deepEqual(
			childrenByParent.get('root')?.map((item) => item.id),
			['child-a', 'child-b']
		);
		assert.equal(childrenByParent.has('next'), false);
	});

	it('treats a child without a parent in the list as a root', () => {
		const { displayChapters } = buildChapterDisplayOrder([
			chapter('orphan', { parentChapterId: 'missing' })
		]);
		assert.deepEqual(
			displayChapters.map((item) => item.id),
			['orphan']
		);
	});
});

describe('chapterPartIndex', () => {
	const parent = chapter('root');
	const child = chapter('child', { parentChapterId: 'root' });
	const order = buildChapterDisplayOrder([parent, child]);
	it('returns 1 for a parent with children, 0 for a standalone chapter', () => {
		assert.equal(chapterPartIndex(parent, order.childrenByParent), 1);
		assert.equal(chapterPartIndex(chapter('solo'), order.childrenByParent), 0);
	});
	it('respects explicit partOrder and defaults children to 2', () => {
		assert.equal(chapterPartIndex(child, order.childrenByParent), 2);
		assert.equal(chapterPartIndex({ ...parent, partOrder: 3 }, order.childrenByParent), 3);
		assert.equal(chapterPartIndex({ ...child, partOrder: 5 }, order.childrenByParent), 5);
	});
});

describe('buildVersionTrackMap', () => {
	it('keeps only the selected version and lets the last entry win', () => {
		const map = buildVersionTrackMap(
			[
				version('ch-1', 'anna'),
				version('ch-2', 'boris'),
				version('ch-2', 'anna', { title: 'last' })
			],
			'anna'
		);
		assert.deepEqual([...map.keys()], ['ch-1', 'ch-2']);
		assert.equal(map.get('ch-2')?.title, 'last');
	});
});

describe('buildProgressMap', () => {
	it('maps server progress to version-qualified keys and converts dates', () => {
		const map = buildProgressMap(
			[
				{
					chapterId: 'ch-1',
					versionId: 'default',
					progressSeconds: 30,
					isCompleted: true,
					updatedAt: '2026-01-01T00:00:00.000Z'
				},
				{
					chapterId: 'ch-1',
					versionId: 'anna',
					progressSeconds: 40,
					isCompleted: null,
					updatedAt: null
				}
			],
			[]
		);
		assert.equal(map.get('ch-1')?.progressSeconds, 30);
		assert.equal(map.get('ch-1')?.isCompleted, true);
		assert.equal(map.get('ch-1')?.baseChapterId, 'ch-1');
		assert.equal(map.get('ch-1::anna')?.progressSeconds, 40);
		assert.equal(map.get('ch-1::anna')?.updatedAt, 0);
	});

	it('prefers newer local progress and ignores broadcasts and older rows', () => {
		const map = buildProgressMap(
			[
				{
					chapterId: 'ch-1',
					versionId: 'default',
					progressSeconds: 30,
					isCompleted: false,
					updatedAt: new Date(200).toISOString()
				}
			],
			[
				progress('ch-1', { progressSeconds: 35, updatedAt: 100 }),
				progress('ch-1', { progressSeconds: 50, updatedAt: 300 }),
				progress('ch-2', { broadcastId: 'b-1' }),
				progress('broadcast-progress:b-2')
			]
		);
		assert.equal(map.get('ch-1')?.progressSeconds, 50);
		assert.equal(map.has('ch-2'), false);
		assert.equal(map.has('broadcast-progress:b-2'), false);
	});
});

describe('like helpers', () => {
	it('builds liked ids and version like count map', () => {
		assert.deepEqual(
			[
				...buildLikedChapterIds([
					{ chapterId: 'ch-1', createdAt: 1 },
					{ chapterId: 'ch-2', createdAt: 2 }
				])
			],
			['ch-1', 'ch-2']
		);
		const map = buildVersionLikeCountMap([
			{ chapterId: 'ch-1', versionId: 'default', count: 4 },
			{ chapterId: 'ch-1', versionId: 'anna', count: 7 }
		]);
		assert.equal(map.get('ch-1'), 4);
		assert.equal(map.get('ch-1::anna'), 7);
	});

	it('resolves like count precedence and default-version fallback', () => {
		const item = chapter('ch-1', { likesCount: 9 });
		const versionLikes = new Map([['ch-1::anna', 3]]);
		assert.equal(resolveChapterLikeCount(item, 'default', { ch: 1 }, {}, versionLikes), 9);
		assert.equal(resolveChapterLikeCount(item, 'default', {}, {}, versionLikes), 9);
		assert.equal(resolveChapterLikeCount(item, 'anna', {}, {}, versionLikes), 3);
		assert.equal(resolveChapterLikeCount(item, 'anna', { 'ch-1::anna': 11 }, {}, versionLikes), 11);
		assert.equal(resolveChapterLikeCount(item, 'anna', {}, { 'ch-1::anna': 12 }, versionLikes), 12);
		assert.equal(resolveChapterLikeCount(item, 'boris', {}, {}, versionLikes), 0);
	});
});

describe('buildSelectedVersionTracks', () => {
	const chapters = [
		chapter('ch-1', { durationSeconds: 60 }),
		chapter('ch-2', { durationSeconds: 61 })
	];
	const volume = {
		id: 'vol-1',
		bookId: 'book-1',
		volumeNumber: 1,
		title: 'Том 1',
		coverUrl: '/cover.jpg',
		blurhash: 'hash',
		likesCount: 0
	};

	it('builds the default queue from chapter audio', () => {
		const tracks = buildSelectedVersionTracks({
			displayChapters: chapters,
			activeVersionId: 'default',
			isDefaultVersion: true,
			versionTrackFor: () => undefined,
			volume,
			bookId: 'book-1'
		});
		assert.equal(tracks.length, 2);
		assert.deepEqual(tracks[0], {
			id: 'ch-1',
			url: '/audio/ch-1.mp3',
			title: 'Глава ch-1',
			duration: 60,
			versionId: 'default',
			artwork: '/cover.jpg',
			blurhash: 'hash',
			album: 'Том 1',
			volumeId: 'vol-1',
			bookId: 'book-1'
		});
	});

	it('skips chapters missing in a named version and falls back to the chapter title', () => {
		const tracks = buildSelectedVersionTracks({
			displayChapters: chapters,
			activeVersionId: 'anna',
			isDefaultVersion: false,
			versionTrackFor: (chapterId) =>
				chapterId === 'ch-2' ? version('ch-2', 'anna', { title: '' }) : undefined,
			volume,
			bookId: 'book-1'
		});
		assert.equal(tracks.length, 1);
		assert.equal(tracks[0]?.id, 'ch-2');
		assert.equal(tracks[0]?.title, 'Глава ch-2');
		assert.equal(tracks[0]?.versionId, 'anna');
		assert.equal(tracks[0]?.duration, 70);
	});
});

describe('playback helpers', () => {
	it('resolves durations and resume positions', () => {
		assert.equal(resolvePlaybackDuration(60, 70, 0), 70);
		assert.equal(resolvePlaybackDuration(60, 70, 50), 50);
		assert.equal(resolvePlaybackDuration(60, undefined, 0), 60);
		assert.equal(resolvePlaybackDuration(0, undefined, 0), 0);
		assert.equal(resolveChapterStartTime(undefined), 0);
		assert.equal(resolveChapterStartTime(progress('ch-1', { progressSeconds: 42 })), 42);
		assert.equal(
			resolveChapterStartTime(progress('ch-1', { progressSeconds: 42, isCompleted: true })),
			0
		);
		assert.equal(resolveChapterStartTime(progress('ch-1', { progressSeconds: 0 })), 0);
	});

	it('clamps seek ratio inside the row', () => {
		assert.equal(seekRatio(150, 100, 200), 0.25);
		assert.equal(seekRatio(0, 100, 200), 0);
		assert.equal(seekRatio(500, 100, 200), 1);
		assert.equal(seekRatio(50, 100, 0), 0);
	});
});
