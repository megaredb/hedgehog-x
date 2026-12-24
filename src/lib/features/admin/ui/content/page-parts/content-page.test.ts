import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AdminArchiveTrack, AdminIllustration } from '../types';
import {
	applyIllustrationDrop,
	buildContentNavigationSearch,
	buildIllustrationTimings,
	buildSortSearch,
	contentStatusLabel,
	contentStatusVariant,
	draggableIllustrations,
	fileNameFromUrl,
	groupTracksByChapter,
	illustrationDropIndex,
	isIllustrationImageFile,
	moveBookOrder,
	nextSortDirection,
	orderIllustrations,
	queryChoice
} from './content-page';

function illustration(id: string, sortOrder: number): AdminIllustration {
	return {
		id,
		volumeId: 'volume-1',
		imageUrl: `/media/${id}.webp`,
		blurhash: null,
		caption: null,
		sortOrder,
		createdAt: null,
		updatedAt: null
	};
}

function track(id: string, chapterId: string): AdminArchiveTrack {
	return {
		id,
		chapterId,
		versionId: 'default',
		title: id,
		audioUrl: `/audio/${id}.mp3`,
		audioSizeBytes: null,
		durationSeconds: 60,
		telegramPostUrl: null,
		chapterStart: 0,
		chapterEnd: 60,
		createdAt: null,
		chapterNumber: 1,
		chapterTitle: 'Глава 1',
		chapterAudioUrl: '/audio/chapter.mp3'
	};
}

describe('content query guards', () => {
	it('accepts only the known sort literals and falls back for the rest', () => {
		const params = new URLSearchParams('vsort=title&vdir=desc&csort=bad&cdir=nope');
		assert.equal(queryChoice(params, 'vsort', ['number', 'title'], 'number'), 'title');
		assert.equal(queryChoice(params, 'vdir', ['asc', 'desc'], 'asc'), 'desc');
		assert.equal(queryChoice(params, 'csort', ['number', 'title'], 'number'), 'number');
		assert.equal(queryChoice(params, 'cdir', ['asc', 'desc'], 'asc'), 'asc');
		assert.equal(queryChoice(new URLSearchParams(''), 'vsort', ['number'], 'number'), 'number');
	});

	it('toggles the sort direction', () => {
		assert.equal(nextSortDirection('asc'), 'desc');
		assert.equal(nextSortDirection('desc'), 'asc');
	});

	it('patches only the given query keys and keeps the hash', () => {
		const url = new URL('https://example.test/admin/content?book=b1&csort=title&cpage=3#top');
		const search = buildSortSearch(url, { cpage: null, cdir: 'desc' });
		assert.equal(search, '?book=b1&csort=title&cdir=desc#top');
		assert.equal(buildSortSearch(url, { csort: '' }), '?book=b1&cpage=3#top');
	});

	it('resets dialog keys and drops pagination only when the volume changes', () => {
		const url = new URL(
			'https://example.test/admin/content?book=b1&volume=v1&tab=chapters&edit=x&chapter=c&new=book&q=old&cpage=2&ipage=4&vsort=title'
		);
		const same = buildContentNavigationSearch(
			url,
			{ book: 'b1', volume: 'v1', tab: 'illustrations' },
			{ bookId: 'b1', volumeId: 'v1' }
		);
		assert.equal(same, '?cpage=2&ipage=4&vsort=title&book=b1&volume=v1&tab=illustrations');

		const other = buildContentNavigationSearch(
			url,
			{ book: 'b2', volume: 'v9', tab: 'chapters', q: 'название' },
			{ bookId: 'b1', volumeId: 'v1' }
		);
		assert.equal(
			other,
			'?vsort=title&book=b2&volume=v9&tab=chapters&q=%D0%BD%D0%B0%D0%B7%D0%B2%D0%B0%D0%BD%D0%B8%D0%B5'
		);

		const changedBook = buildContentNavigationSearch(
			url,
			{ book: 'b2' },
			{ bookId: 'b1', volumeId: 'v1' }
		);
		assert.equal(changedBook.includes('cpage'), false);
		assert.equal(changedBook.includes('ipage'), false);
	});
});

describe('illustration timings and ordering', () => {
	const chapters = [
		{ id: 'c1', chapterNumber: 1, title: 'Первая' },
		{ id: 'c2', chapterNumber: 2, title: 'Вторая' }
	];

	it('keeps the earliest chapter/time per illustration and skips unknown chapters', () => {
		const map = buildIllustrationTimings(chapters, [
			{ chapterId: 'c2', illustrationId: 'i1', showAtSeconds: 30 },
			{ chapterId: 'c1', illustrationId: 'i1', showAtSeconds: 90 },
			{ chapterId: 'c1', illustrationId: 'i1', showAtSeconds: 40 },
			{ chapterId: 'unknown', illustrationId: 'i2', showAtSeconds: 1 }
		]);
		assert.deepEqual(map.get('i1'), {
			chapterNumber: 1,
			chapterTitle: 'Первая',
			showAtSeconds: 40
		});
		assert.equal(map.has('i2'), false);
		assert.equal(map.size, 1);
	});

	it('orders timed illustrations before manual ones and sorts each group', () => {
		const items = [
			illustration('manual-b', 2),
			illustration('timed-b', 5),
			illustration('manual-a', 2),
			illustration('timed-a', 9)
		];
		const timings = buildIllustrationTimings(chapters, [
			{ chapterId: 'c2', illustrationId: 'timed-b', showAtSeconds: 10 },
			{ chapterId: 'c1', illustrationId: 'timed-a', showAtSeconds: 100 }
		]);
		const ordered = orderIllustrations(items, timings);
		assert.deepEqual(
			ordered.map((item) => item.id),
			['timed-a', 'timed-b', 'manual-a', 'manual-b']
		);
		assert.deepEqual(
			draggableIllustrations(ordered, timings).map((item) => item.id),
			['manual-a', 'manual-b']
		);
	});
});

describe('drag reordering', () => {
	it('moves a book onto the target position and returns null for unknown ids', () => {
		assert.deepEqual(moveBookOrder(['a', 'b', 'c', 'd'], 'a', 'c'), ['b', 'c', 'a', 'd']);
		assert.deepEqual(moveBookOrder(['a', 'b', 'c'], 'c', 'a'), ['c', 'a', 'b']);
		assert.equal(moveBookOrder(['a', 'b'], 'x', 'a'), null);
		assert.equal(moveBookOrder(['a', 'b'], 'a', 'x'), null);
	});

	it('applies an illustration drop index with the drag-down offset', () => {
		assert.deepEqual(applyIllustrationDrop(['a', 'b', 'c'], 'a', 2), ['b', 'a', 'c']);
		assert.deepEqual(applyIllustrationDrop(['a', 'b', 'c'], 'a', 3), ['b', 'c', 'a']);
		assert.deepEqual(applyIllustrationDrop(['a', 'b', 'c'], 'c', 0), ['c', 'a', 'b']);
		assert.deepEqual(applyIllustrationDrop(['a', 'b', 'c'], 'b', 99), ['a', 'c', 'b']);
		assert.equal(applyIllustrationDrop(['a'], 'x', 1), null);
	});

	it('computes the drop index from an explicit hit (left or right half)', () => {
		const cards = [
			{ id: 'a', rect: { left: 0, top: 0, right: 100, bottom: 100, width: 100 } },
			{ id: 'b', rect: { left: 110, top: 0, right: 210, bottom: 100, width: 100 } }
		];
		assert.equal(illustrationDropIndex(['a', 'b'], cards, 10, 50, 'a'), 0);
		assert.equal(illustrationDropIndex(['a', 'b'], cards, 90, 50, 'b'), 1);
		assert.equal(illustrationDropIndex(['a', 'b'], cards, 200, 50, 'b'), 2);
	});

	it('falls back to the closest card when there is no hit', () => {
		const cards = [
			{ id: 'a', rect: { left: 0, top: 0, right: 100, bottom: 100, width: 100 } },
			{ id: 'b', rect: { left: 110, top: 0, right: 210, bottom: 100, width: 100 } }
		];
		assert.equal(illustrationDropIndex(['a', 'b'], cards, 10, 200, null), 0);
		assert.equal(illustrationDropIndex(['a', 'b'], cards, 190, 200, null), 2);
		assert.equal(illustrationDropIndex(['a', 'b'], cards, 105, 50, null), 1);
		assert.equal(illustrationDropIndex(['a', 'b'], cards, 50, 50, 'ghost'), 0);
		assert.equal(illustrationDropIndex(['a'], [], 50, 50, null), 0);
	});
});

describe('content model labels and helpers', () => {
	it('maps statuses to the shared admin labels and variants', () => {
		assert.equal(contentStatusLabel('completed'), 'Завершён');
		assert.equal(contentStatusLabel('ongoing'), 'Выходит');
		assert.equal(contentStatusLabel('hiatus'), 'Пауза');
		assert.equal(contentStatusLabel('dropped'), 'Заморожен');
		assert.equal(contentStatusLabel('unknown'), 'unknown');
		assert.equal(contentStatusLabel(null), '—');
		assert.equal(contentStatusVariant('completed'), 'secondary');
		assert.equal(contentStatusVariant('ongoing'), 'outline');
		assert.equal(contentStatusVariant(null), 'outline');
	});

	it('groups archive tracks by chapter', () => {
		const map = groupTracksByChapter([track('t1', 'c1'), track('t2', 'c2'), track('t3', 'c1')]);
		assert.deepEqual(
			map.c1.map((item) => item.id),
			['t1', 't3']
		);
		assert.deepEqual(
			map.c2.map((item) => item.id),
			['t2']
		);
		assert.equal(Object.getPrototypeOf(map), null);
	});

	it('recognises illustration image files by mime or extension', () => {
		assert.equal(isIllustrationImageFile({ type: 'image/webp', name: 'a' }), true);
		assert.equal(isIllustrationImageFile({ type: '', name: 'Cover.JPG' }), true);
		assert.equal(isIllustrationImageFile({ type: '', name: 'audio.mp3' }), false);
	});

	it('extracts a readable file name from a media URL', () => {
		assert.equal(
			fileNameFromUrl('https://cdn.test/media/%D0%BE%D0%B1%D0%BB%D0%BE%D0%B6%D0%BA%D0%B0.webp?x=1'),
			'обложка.webp'
		);
		assert.equal(fileNameFromUrl('/audio/intro.mp3'), 'intro.mp3');
		assert.equal(fileNameFromUrl(''), '—');
	});
});
