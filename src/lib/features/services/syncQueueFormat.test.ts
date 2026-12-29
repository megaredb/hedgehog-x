import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SyncItem } from '$lib/features/offline-db';
import { compareSyncQueueOrder } from '$lib/features/services/syncQueueFormat';

function item(id: number, timestamp: number): SyncItem {
	return { id, timestamp, action: 'UPDATE_PROGRESS', payload: {} };
}

test('compareSyncQueueOrder sorts by timestamp and breaks ties by id', () => {
	const sorted = [item(2, 100), item(3, 50), item(1, 100), item(5, 50)].sort(compareSyncQueueOrder);
	assert.deepEqual(
		sorted.map((entry) => entry.id),
		[3, 5, 1, 2]
	);
});
