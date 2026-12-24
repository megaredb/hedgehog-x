import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { BroadcastPlaylistItem } from '$lib/entities/broadcast';
import {
	groupProgramByVolume,
	moveChapterIds,
	moveVolumeIds,
	reorderChapterIds,
	reorderVolumeIds
} from './program-panel-groups';

function item(
	id: string,
	bookId: string,
	volumeId: string,
	position: number
): BroadcastPlaylistItem {
	return {
		id,
		broadcastId: 'demo-live',
		position,
		chapterId: 'chapter-' + id,
		versionId: 'default',
		title: 'Глава ' + id,
		chapterNumber: position + 1,
		volumeId,
		volumeTitle: 'Том ' + volumeId,
		bookId,
		bookTitle: 'Книга ' + bookId,
		audioUrl: '/audio/' + id + '.mp3',
		durationSeconds: 60,
		volumeCoverUrl: null,
		volumeDurationSeconds: 120,
		createdAt: '2026-12-20T10:00:00.000Z'
	};
}

// a, b, c live in one volume; d sits in a second volume of the same book.
const items = [
	item('a', 'book-1', 'vol-1', 0),
	item('b', 'book-1', 'vol-1', 1),
	item('c', 'book-1', 'vol-1', 2),
	item('d', 'book-1', 'vol-2', 3),
	item('e', 'book-1', 'vol-2', 4)
];

describe('groupProgramByVolume', () => {
	it('keeps flat indexes and groups by book+volume', () => {
		const groups = groupProgramByVolume(items);
		assert.deepEqual(
			groups.map((group) => group.key),
			['book-1:vol-1', 'book-1:vol-2']
		);
		assert.deepEqual(
			groups[0].rows.map((row) => [row.item.id, row.index]),
			[
				['a', 0],
				['b', 1],
				['c', 2]
			]
		);
		assert.deepEqual(
			groups[1].rows.map((row) => [row.item.id, row.index]),
			[
				['d', 3],
				['e', 4]
			]
		);
		assert.equal(groups[0].volumeDurationSeconds, 120);
	});
});

describe('chapter reorder', () => {
	it('moves a chapter inside its volume and reports the 1-based position', () => {
		const groups = groupProgramByVolume(items);
		assert.deepEqual(moveChapterIds(groups, 'b', 1), {
			ids: ['a', 'c', 'b', 'd', 'e'],
			position: 3
		});
		assert.deepEqual(moveChapterIds(groups, 'b', -1), {
			ids: ['b', 'a', 'c', 'd', 'e'],
			position: 1
		});
	});

	it('refuses moves outside the volume or onto the same place', () => {
		const groups = groupProgramByVolume(items);
		assert.equal(moveChapterIds(groups, 'a', -1), null);
		assert.equal(moveChapterIds(groups, 'c', 1), null);
		assert.equal(moveChapterIds(groups, 'e', 1), null);
		assert.equal(moveChapterIds(groups, 'missing', 1), null);
		assert.equal(reorderChapterIds(groups, 'b', 'b'), null);
		assert.equal(reorderChapterIds(groups, 'b', 'd'), null);
		assert.deepEqual(reorderChapterIds(groups, 'e', 'd'), {
			ids: ['a', 'b', 'c', 'e', 'd'],
			position: 4
		});
	});

	it('reports the flat programme position inside a later volume', () => {
		const groups = groupProgramByVolume(items);
		assert.deepEqual(moveChapterIds(groups, 'e', -1), {
			ids: ['a', 'b', 'c', 'e', 'd'],
			position: 4
		});
	});

	it('drops a chapter onto another chapter of the same volume', () => {
		const groups = groupProgramByVolume(items);
		assert.deepEqual(reorderChapterIds(groups, 'c', 'a'), {
			ids: ['c', 'a', 'b', 'd', 'e'],
			position: 1
		});
	});
});

describe('volume reorder', () => {
	it('moves a whole volume block one step', () => {
		const groups = groupProgramByVolume(items);
		assert.deepEqual(moveVolumeIds(groups, 0, 1), {
			ids: ['d', 'e', 'a', 'b', 'c'],
			position: 2
		});
		assert.equal(moveVolumeIds(groups, 0, -1), null);
		assert.equal(moveVolumeIds(groups, 1, 1), null);
	});

	it('reorders volume blocks by key and ignores unknown keys', () => {
		const groups = groupProgramByVolume(items);
		assert.deepEqual(reorderVolumeIds(groups, 'book-1:vol-2', 'book-1:vol-1'), {
			ids: ['d', 'e', 'a', 'b', 'c'],
			position: 1
		});
		assert.equal(reorderVolumeIds(groups, 'missing', 'book-1:vol-1'), null);
	});

	it('does not mutate the source grouping', () => {
		const groups = groupProgramByVolume(items);
		moveChapterIds(groups, 'a', 1);
		moveVolumeIds(groups, 0, 1);
		assert.deepEqual(
			groups.flatMap((group) => group.rows.map((row) => row.item.id)),
			['a', 'b', 'c', 'd', 'e']
		);
	});
});
