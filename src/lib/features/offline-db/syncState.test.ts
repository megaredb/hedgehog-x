import test from 'node:test';
import assert from 'node:assert/strict';
import { getOwnerIdFrom } from '$lib/features/offline-db/syncState';

test('owner lookup returns null when the injected database has no meta table', async () => {
	assert.equal(await getOwnerIdFrom({}), null);
});

test('owner lookup reads the shared syncOwner record', async () => {
	const database = {
		meta: {
			get: async (key: string) =>
				key === 'syncOwner' ? { userId: 'user-1', updatedAt: 1 } : undefined
		}
	};
	assert.equal(await getOwnerIdFrom(database), 'user-1');
});

test('owner lookup treats a missing owner record as guest', async () => {
	const database = { meta: { get: async () => undefined } };
	assert.equal(await getOwnerIdFrom(database), null);
});
