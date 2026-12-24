import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { BroadcastPlaylistRow } from '$lib/entities/broadcast';
import {
	changePlaylistItemVersion,
	mergePlaylistSelection,
	movePlaylistItem,
	playlistRowBreadcrumb,
	playlistRowLabel,
	removePlaylistItem
} from '$lib/features/broadcasts/ui/list-parts/playlist-editing';

function row(key: string, chapterId: string, versionId = 'default'): BroadcastPlaylistRow {
	return { key, chapterId, versionId };
}

describe('playlist editing helpers', () => {
	it('keeps existing rows and appends new chapters with fresh keys', () => {
		const items = [row('a', 'ch-1'), row('b', 'ch-2', 'v-2')];
		let key = 0;
		const result = mergePlaylistSelection(items, ['ch-2', 'ch-3'], 100, () => String(++key));
		assert.equal(result.changed, true);
		assert.deepEqual(result.items, [row('b', 'ch-2', 'v-2'), row('new-1', 'ch-3')]);
		assert.equal(key, 1);
	});

	it('caps only the newly added chapters by the remaining limit', () => {
		let key = 0;
		const result = mergePlaylistSelection(
			[row('a', 'ch-1')],
			['ch-1', 'ch-2', 'ch-3', 'ch-4'],
			3,
			() => String(++key)
		);
		assert.deepEqual(
			result.items.map((item) => item.chapterId),
			['ch-1', 'ch-2', 'ch-3']
		);
	});

	it('reports no change for identical selection but drops removed chapters', () => {
		const items = [row('a', 'ch-1'), row('b', 'ch-2')];
		const same = mergePlaylistSelection(items, ['ch-1', 'ch-2'], 100, () => 'unused');
		assert.equal(same.changed, false);
		const removed = mergePlaylistSelection(items, ['ch-2'], 100, () => 'new-1');
		assert.equal(removed.changed, true);
		assert.deepEqual(
			removed.items.map((item) => item.chapterId),
			['ch-2']
		);
		assert.equal(removed.items[0], items[1]);
	});

	it('moves rows within bounds and returns null for no-op moves', () => {
		const items = [row('a', 'ch-1'), row('b', 'ch-2'), row('c', 'ch-3')];
		assert.deepEqual(
			movePlaylistItem(items, 0, 2)?.map((item) => item.key),
			['b', 'c', 'a']
		);
		assert.equal(movePlaylistItem(items, 1, 1), null);
		assert.equal(movePlaylistItem(items, -1, 0), null);
		assert.equal(movePlaylistItem(items, 0, 3), null);
		assert.deepEqual(
			items.map((item) => item.key),
			['a', 'b', 'c']
		);
	});

	it('changes one voice version and normalizes an empty id to default', () => {
		const items = [row('a', 'ch-1'), row('b', 'ch-2', 'v-2')];
		assert.deepEqual(changePlaylistItemVersion(items, 0, 'v-2'), [
			row('a', 'ch-1', 'v-2'),
			items[1]
		]);
		assert.deepEqual(changePlaylistItemVersion(items, 1, ''), [
			items[0],
			row('b', 'ch-2', 'default')
		]);
		assert.equal(changePlaylistItemVersion(items, 1, 'v-2'), null);
		assert.equal(changePlaylistItemVersion(items, 5, 'v-2'), null);
	});

	it('removes a row by index without mutating the input', () => {
		const items = [row('a', 'ch-1'), row('b', 'ch-2')];
		assert.deepEqual(
			removePlaylistItem(items, 0).map((item) => item.key),
			['b']
		);
		assert.equal(items.length, 2);
	});

	it('builds row label and book/volume breadcrumb', () => {
		assert.equal(
			playlistRowLabel({ chapterNumber: 3, title: 'Глава' }, 'Без названия'),
			'3. Глава'
		);
		assert.equal(
			playlistRowLabel({ chapterNumber: null, title: '' }, 'Без названия'),
			'Без названия'
		);
		assert.equal(
			playlistRowBreadcrumb({ bookTitle: 'Книга', volumeTitle: 'Том 1' }),
			'Книга · Том 1'
		);
		assert.equal(playlistRowBreadcrumb({ bookTitle: null, volumeTitle: null }), '');
	});
});
