import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSettingsCache } from '$lib/server/settings-cache';

describe('createSettingsCache', () => {
	it('loads the fallback, serves cached clones until the TTL expires, and reloads on force/invalidate', async () => {
		let stored: unknown;
		let reads = 0;
		let now = 1000;
		const afterLoad: number[] = [];
		const cache = createSettingsCache<{ n: number }>({
			key: 'unit',
			normalize: (value) => ({ n: Number((value as { n?: number } | null)?.n ?? 0) }),
			fallback: () => ({ n: -1 }),
			clone: (value) => ({ ...value }),
			read: async () => {
				reads += 1;
				return stored;
			},
			ttlMs: 100,
			now: () => now,
			afterLoad: (value) => afterLoad.push(value.n)
		});

		const first = await cache.load();
		assert.deepEqual(first, { n: -1 });
		assert.equal(reads, 1);
		assert.deepEqual(afterLoad, [-1]);

		first.n = 99; // The returned value is a clone, not the cached instance.
		stored = { n: 5 };
		assert.deepEqual(await cache.load(), { n: -1 });
		assert.equal(reads, 1);

		now += 100;
		assert.deepEqual(await cache.load(), { n: 5 });
		assert.equal(reads, 2);

		stored = { n: 6 };
		assert.deepEqual(await cache.load(true), { n: 6 });
		assert.equal(reads, 3);

		stored = { n: 7 };
		cache.invalidate();
		assert.deepEqual(await cache.load(), { n: 7 });
		assert.equal(reads, 4);
		assert.deepEqual(afterLoad, [-1, 5, 6, 7]);
	});

	it('normalizes before save, persists the stored shape, primes the cache, and returns clones', async () => {
		let stored: unknown;
		const writes: unknown[] = [];
		let reads = 0;
		let now = 5000;
		const cache = createSettingsCache<{ n: number }>({
			key: 'unit',
			normalize: (value) => ({
				n: Math.min(10, Math.max(0, Math.floor(Number((value as { n?: unknown } | null)?.n ?? 0))))
			}),
			fallback: () => ({ n: 0 }),
			clone: (value) => ({ ...value }),
			fromStored: (raw) => ({ n: (raw as { storedN?: number }).storedN }),
			toStored: (value) => ({ storedN: value.n }),
			read: async () => {
				reads += 1;
				return stored;
			},
			write: async (value) => {
				stored = value;
				writes.push(value);
			},
			ttlMs: 100,
			now: () => now
		});

		const saved = await cache.save({ n: 42 });
		assert.deepEqual(saved, { n: 10 });
		assert.deepEqual(writes, [{ storedN: 10 }]);
		assert.equal(reads, 0);

		saved.n = 0;
		assert.deepEqual(await cache.load(), { n: 10 });
		assert.equal(reads, 0);

		now += 100;
		assert.deepEqual(await cache.load(), { n: 10 });
		assert.equal(reads, 1);
	});
});
