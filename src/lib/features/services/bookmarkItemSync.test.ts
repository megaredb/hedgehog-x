import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { toServerBookmarkUpdate } from '$lib/features/services/syncQueueCompaction';
import type { SyncItem } from '$lib/features/offline-db';

function bookmarkItem(payload: Record<string, unknown>): SyncItem {
	return { action: 'ADD_BOOKMARK', payload, timestamp: 1, ownerUserId: 'u1' };
}

describe('bookmark broadcastItemId sync payload', () => {
	it('passes broadcastItemId + broadcastId to server bookmark updates', () => {
		const update = toServerBookmarkUpdate(
			bookmarkItem({
				id: 'bm1',
				chapterId: 'chapter-b',
				broadcastId: 'b1',
				broadcastItemId: 'item-b',
				versionId: 'default',
				timestampSeconds: 12,
				endTimestampSeconds: 20,
				note: 'note'
			})
		);
		assert.deepEqual(update, {
			id: 'bm1',
			chapterId: 'chapter-b',
			broadcastId: 'b1',
			broadcastItemId: 'item-b',
			versionId: 'default',
			timestampSeconds: 12,
			endTimestampSeconds: 20,
			note: 'note',
			action: 'upsert'
		});
	});

	it('keeps legacy/ordinary bookmarks valid with a null item binding', () => {
		const update = toServerBookmarkUpdate(
			bookmarkItem({
				id: 'bm2',
				chapterId: 'chapter-a',
				versionId: 'default',
				timestampSeconds: 5
			})
		);
		assert.equal(update?.action, 'upsert');
		assert.equal(update?.action === 'upsert' ? update.broadcastItemId : 'x', null);
		assert.equal(update?.action === 'upsert' ? update.broadcastId : 'x', null);
	});
});
