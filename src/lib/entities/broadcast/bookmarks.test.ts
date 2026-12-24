import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	bookmarkMatchesBroadcastItem,
	filterBookmarksForBroadcastItem
} from '$lib/entities/broadcast/bookmarks';

const scope = { itemId: 'item-b', chapterId: 'chapter-b', versionId: 'default' };

describe('broadcast bookmark item binding', () => {
	it('matches itemId + versionId for newly created bookmarks', () => {
		assert.equal(
			bookmarkMatchesBroadcastItem(
				{ chapterId: 'chapter-b', versionId: 'default', broadcastItemId: 'item-b' },
				scope
			),
			true
		);
		assert.equal(
			bookmarkMatchesBroadcastItem(
				{ chapterId: 'chapter-b', versionId: 'other', broadcastItemId: 'item-b' },
				scope
			),
			false
		);
		assert.equal(
			bookmarkMatchesBroadcastItem(
				{ chapterId: 'chapter-b', versionId: 'default', broadcastItemId: 'item-a' },
				scope
			),
			false
		);
		assert.equal(
			bookmarkMatchesBroadcastItem(
				{ chapterId: 'chapter-b', versionId: 'default', broadcastItemId: 'item-b' },
				{ ...scope, itemId: null }
			),
			false
		);
	});

	it('keeps chapterId + versionId fallback for legacy bookmarks without broadcastItemId', () => {
		assert.equal(
			bookmarkMatchesBroadcastItem({ chapterId: 'chapter-b', versionId: 'default' }, scope),
			true
		);
		assert.equal(
			bookmarkMatchesBroadcastItem(
				{ chapterId: 'chapter-b', versionId: 'default', broadcastItemId: null },
				scope
			),
			true
		);
		assert.equal(
			bookmarkMatchesBroadcastItem({ chapterId: 'chapter-b', versionId: 'other' }, scope),
			false
		);
		assert.equal(
			bookmarkMatchesBroadcastItem({ chapterId: 'chapter-a', versionId: 'default' }, scope),
			false
		);
		// A bookmark bound to an item never falls back to chapter matching.
		assert.equal(
			bookmarkMatchesBroadcastItem(
				{ chapterId: 'chapter-b', versionId: 'default', broadcastItemId: 'item-a' },
				{ ...scope, itemId: null }
			),
			false
		);
	});

	it('filters only the current item and excludes same-chapter bookmarks from other items', () => {
		const rows = [
			{ id: 'new-b', chapterId: 'chapter-b', versionId: 'default', broadcastItemId: 'item-b' },
			{ id: 'new-a', chapterId: 'chapter-b', versionId: 'default', broadcastItemId: 'item-a' },
			{ id: 'legacy-b', chapterId: 'chapter-b', versionId: 'default' },
			{ id: 'legacy-a', chapterId: 'chapter-a', versionId: 'default' },
			{ id: 'wrong-version', chapterId: 'chapter-b', versionId: 'other', broadcastItemId: 'item-b' }
		];
		assert.deepEqual(
			filterBookmarksForBroadcastItem(rows, scope).map((row) => row.id),
			['new-b', 'legacy-b']
		);
	});
});
