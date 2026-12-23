import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { BroadcastPlaylistItem } from '$lib/entities/broadcast/domain';
import { resolveBroadcastProgramOrder } from '$lib/entities/broadcast/program-reorder';

function item(id: string, position: number): BroadcastPlaylistItem {
	return {
		id,
		broadcastId: 'b',
		position,
		chapterId: `c-${id}`,
		versionId: 'default',
		title: id,
		chapterNumber: position + 1,
		volumeId: 'v',
		volumeTitle: 'v',
		bookId: 'bk',
		bookTitle: 'b',
		audioUrl: '/a.mp3',
		durationSeconds: 100,
		createdAt: new Date(0)
	};
}

describe('resolveBroadcastProgramOrder', () => {
	it('allows arbitrary order among unlocked future items', () => {
		const items = [item('a', 0), item('b', 1), item('c', 2), item('d', 3)];
		const next = resolveBroadcastProgramOrder(items, new Set(['a', 'b']), ['a', 'b', 'd', 'c']);
		assert.deepEqual(next, ['a', 'b', 'd', 'c']);
	});
	it('rejects moving an already heard or current item', () => {
		const items = [item('a', 0), item('b', 1), item('c', 2)];
		assert.equal(resolveBroadcastProgramOrder(items, new Set(['a']), ['b', 'a', 'c']), null);
	});
	it('rejects unknown, duplicate or missing item ids', () => {
		const items = [item('a', 0), item('b', 1), item('c', 2)];
		assert.equal(resolveBroadcastProgramOrder(items, new Set<string>(), ['a', 'b', 'x']), null);
		assert.equal(resolveBroadcastProgramOrder(items, new Set<string>(), ['a', 'a', 'b']), null);
		assert.equal(resolveBroadcastProgramOrder(items, new Set<string>(), ['a', 'b']), null);
	});
});
