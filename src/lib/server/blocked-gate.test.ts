import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { clearBlockedCache, invalidateBlockedUser, isBlockedUser } from '$lib/server/blocked-gate';

const BLOCKED_TTL_MS = 10_000;

describe('blocked-account fail-closed gate', () => {
	beforeEach(() => clearBlockedCache());

	it('throws on a database error and does not cache the failure as not blocked', async () => {
		let calls = 0;
		await assert.rejects(
			isBlockedUser('db-error-user', {
				now: () => 1_000,
				load: async () => {
					calls += 1;
					throw new Error('db down');
				}
			}),
			/db down/
		);
		assert.equal(calls, 1);
		// The next lookup must still reach the DB and see the real state.
		const blocked = await isBlockedUser('db-error-user', {
			now: () => 1_000,
			load: async () => {
				calls += 1;
				return { blockedAt: new Date('2026-01-01T00:00:00Z') };
			}
		});
		assert.equal(blocked, true);
		assert.equal(calls, 2);
	});

	it('never caches a blocked account and allows an immediate unblock', async () => {
		let calls = 0;
		const load = async () => {
			calls += 1;
			return { blockedAt: new Date('2026-01-01T00:00:00Z') };
		};
		assert.equal(await isBlockedUser('blocked-user', { now: () => 1_000, load }), true);
		assert.equal(await isBlockedUser('blocked-user', { now: () => 1_001, load }), true);
		assert.equal(calls, 2);
		// Unblocked again: the next lookup sees the new state without a stale TTL.
		assert.equal(
			await isBlockedUser('blocked-user', { now: () => 1_002, load: async () => null }),
			false
		);
	});

	it('caches a successful not-blocked lookup for the short TTL only', async () => {
		let calls = 0;
		const load = async () => {
			calls += 1;
			return null;
		};
		assert.equal(await isBlockedUser('clear-user', { now: () => 5_000, load }), false);
		assert.equal(await isBlockedUser('clear-user', { now: () => 5_001, load }), false);
		assert.equal(calls, 1);
		assert.equal(
			await isBlockedUser('clear-user', { now: () => 5_000 + BLOCKED_TTL_MS, load }),
			false
		);
		assert.equal(calls, 2);
	});

	it('fresh lookups (session creation) bypass and refresh the cache', async () => {
		let calls = 0;
		const load = async () => {
			calls += 1;
			return null;
		};
		assert.equal(await isBlockedUser('fresh-user', { now: () => 7_000, load }), false);
		assert.equal(calls, 1);
		assert.equal(await isBlockedUser('fresh-user', { now: () => 7_001, fresh: true, load }), false);
		assert.equal(calls, 2);
		// Fresh success refreshes the TTL for the regular hooks path.
		assert.equal(await isBlockedUser('fresh-user', { now: () => 7_002, load }), false);
		assert.equal(calls, 2);
	});

	it('evicts a cached allow when a later fresh check throws', async () => {
		let calls = 0;
		const load = async () => {
			calls += 1;
			return null;
		};
		assert.equal(await isBlockedUser('evict-user', { now: () => 9_000, load }), false);
		assert.equal(calls, 1);
		await assert.rejects(
			isBlockedUser('evict-user', {
				now: () => 9_001,
				fresh: true,
				load: async () => {
					throw new Error('db down');
				}
			}),
			/db down/
		);
		assert.equal(await isBlockedUser('evict-user', { now: () => 9_002, load }), false);
		assert.equal(calls, 2);
	});

	it('supports explicit invalidation of a cached allow', async () => {
		let calls = 0;
		const load = async () => {
			calls += 1;
			return null;
		};
		assert.equal(await isBlockedUser('invalidate-user', { now: () => 11_000, load }), false);
		assert.equal(calls, 1);
		invalidateBlockedUser('invalidate-user');
		assert.equal(await isBlockedUser('invalidate-user', { now: () => 11_001, load }), false);
		assert.equal(calls, 2);
	});
});
