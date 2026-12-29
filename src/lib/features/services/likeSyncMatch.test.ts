import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SyncItem } from '$lib/features/offline-db';
import { audioVersionKey, normalizeVersionId } from '$lib/entities/audio';
import { isOwnedChapterLike, isOwnedVolumeLike } from '$lib/features/services/likeSyncMatch';

function item(payload: unknown, ownerUserId: string | null = 'user-1'): SyncItem {
	return {
		id: 1,
		action: 'LIKE_VOLUME',
		payload,
		timestamp: 1,
		ownerUserId
	};
}

test('isOwnedVolumeLike matches volumeId or legacy id for the current owner', () => {
	assert.equal(isOwnedVolumeLike(item({ volumeId: 'v1' }), 'user-1', 'v1'), true);
	assert.equal(isOwnedVolumeLike(item({ id: 'v1' }), 'user-1', 'v1'), true);
	assert.equal(isOwnedVolumeLike(item({ volumeId: 'v2' }), 'user-1', 'v1'), false);
	assert.equal(isOwnedVolumeLike(item({ volumeId: 'v1' }, 'user-2'), 'user-1', 'v1'), false);
	assert.equal(isOwnedVolumeLike(item(null), 'user-1', 'v1'), false);
});

test('isOwnedChapterLike matches the version key and the current owner', () => {
	const key = audioVersionKey('c1', normalizeVersionId('alt'));
	assert.equal(
		isOwnedChapterLike(item({ chapterId: 'c1', versionId: 'alt' }), 'user-1', key),
		true
	);
	assert.equal(isOwnedChapterLike(item({ id: 'c1', versionId: 'alt' }), 'user-1', key), true);
	assert.equal(
		isOwnedChapterLike(item({ chapterId: 'c1', versionId: 'default' }), 'user-1', key),
		false
	);
	assert.equal(
		isOwnedChapterLike(item({ chapterId: 'c1', versionId: 'alt' }, 'user-2'), 'user-1', key),
		false
	);
	assert.equal(isOwnedChapterLike(item({ versionId: 'alt' }), 'user-1', key), false);
});
