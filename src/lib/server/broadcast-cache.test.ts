import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setBoundedCache } from '$lib/server/broadcast-cache';

describe('setBoundedCache', () => {
	it('drops expired entries before evicting live ones', () => {
		const cache = new Map<string, { expiresAt: number }>();
		const now = Date.now();
		cache.set('expired', { expiresAt: now - 1000 });
		cache.set('live', { expiresAt: now + 60_000 });
		setBoundedCache(cache, 'fresh', { expiresAt: now + 120_000 }, 2);
		assert.deepEqual([...cache.keys()], ['live', 'fresh']);
	});

	it('evicts the oldest live entries when the cache is full and nothing expired', () => {
		const cache = new Map<string, { expiresAt: number }>();
		const expiresAt = Date.now() + 60_000;
		for (const key of ['a', 'b', 'c']) {
			setBoundedCache(cache, key, { expiresAt }, 2);
		}
		assert.deepEqual([...cache.keys()], ['b', 'c']);
	});

	it('stays within the bound when all entries are expired', () => {
		const cache = new Map<string, { expiresAt: number }>();
		const now = Date.now();
		cache.set('a', { expiresAt: now - 2 });
		cache.set('b', { expiresAt: now - 1 });
		setBoundedCache(cache, 'c', { expiresAt: now + 1000 }, 2);
		assert.deepEqual([...cache.keys()], ['c']);
	});
});
