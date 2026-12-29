import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { OfflineBookmark, OfflineMeta, SyncItem } from '$lib/features/offline-db';
import { createSyncEngine, type SyncEngineDb } from '$lib/features/services/syncEngine';

function createInMemorySyncDb(initialOwner: string | null = 'user-1') {
	let nextId = 1;
	const queue = new Map<number, SyncItem>();
	const meta = new Map<string, OfflineMeta>();
	const bookmarks = new Map<string, OfflineBookmark>();
	if (initialOwner !== null) {
		meta.set('syncOwner', { key: 'syncOwner', userId: initialOwner, updatedAt: Date.now() });
	}
	const db: SyncEngineDb = {
		meta: {
			async get(key: string) {
				return meta.get(key);
			}
		},
		bookmarks: {
			async get(id: string) {
				return bookmarks.get(id);
			},
			async put(item: OfflineBookmark) {
				bookmarks.set(item.id, { ...item });
			},
			async delete(id: string) {
				bookmarks.delete(id);
			}
		},
		syncQueue: {
			async get(id: number) {
				return queue.get(id);
			},
			async add(item: SyncItem) {
				const id = nextId++;
				queue.set(id, { ...item, id });
				return id;
			},
			async update(id: number, changes: Partial<SyncItem>) {
				const existing = queue.get(id);
				if (!existing) return 0;
				queue.set(id, { ...existing, ...changes, id });
				return 1;
			},
			async delete(id: number) {
				queue.delete(id);
			},
			async bulkDelete(ids: number[]) {
				for (const id of ids) queue.delete(id);
			},
			async toArray() {
				return [...queue.values()];
			},
			where() {
				return {
					equals(action: string) {
						return {
							async toArray() {
								return [...queue.values()].filter((item) => item.action === action);
							}
						};
					},
					anyOf(actions: string[]) {
						const set = new Set(actions);
						return {
							async toArray() {
								return [...queue.values()].filter((item) => set.has(item.action));
							}
						};
					}
				};
			}
		}
	};
	return { db, queue };
}

async function drainMicrotasks(rounds = 10): Promise<void> {
	for (let i = 0; i < rounds; i += 1) {
		await new Promise<void>((resolve) => setImmediate(resolve));
	}
}

async function seedTwoQueues(engine: ReturnType<typeof createSyncEngine>): Promise<void> {
	await engine.enqueueProgress(
		{
			chapterId: 'ch-1',
			versionId: 'default',
			progressSeconds: 10,
			isCompleted: false,
			updatedAt: Date.now()
		},
		'user-1'
	);
	await engine.enqueueListenSession(
		{
			chapterId: 'ch-1',
			versionId: 'default',
			listenedSeconds: 30,
			startedAt: new Date(Date.now() - 30_000).toISOString(),
			dateKey: '2026-12-20'
		},
		'user-1',
		{ schedule: false }
	);
}

describe('syncEngine retry scheduling after failure', () => {
	it('keeps a retry at the extended 60s backoff after two parallel 5xx responses', async (t) => {
		t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
		const store = createInMemorySyncDb('user-1');
		const engine = createSyncEngine({
			database: store.db,
			isOnline: () => true,
			isForceOffline: () => false,
			now: () => Date.now(),
			useCrossTabLock: false
		});
		await seedTwoQueues(engine);

		let failingCalls = 0;
		const failingFetch = (async () => {
			failingCalls += 1;
			return new Response('upstream error', { status: 503 });
		}) as typeof fetch;

		const first = await engine.flushAll({ fetchFn: failingFetch });
		assert.equal(first.deferred, true);
		// User mutations and listen sessions flushed in parallel and both got 5xx.
		assert.equal(failingCalls, 2);

		const originalFetch = globalThis.fetch;
		let retryCalls = 0;
		globalThis.fetch = (async () => {
			retryCalls += 1;
			return new Response('{}', { status: 200 });
		}) as typeof fetch;
		try {
			t.mock.timers.tick(30_000);
			await drainMicrotasks();
			// 30s was the single-failure backoff; the second 5xx extended it to 60s.
			assert.equal(retryCalls, 0);

			t.mock.timers.tick(30_000);
			await drainMicrotasks();
			// The single retry timer was re-armed for the extended deadline.
			assert.equal(retryCalls, 2);
			assert.equal(store.queue.size, 0);
		} finally {
			globalThis.fetch = originalFetch;
			engine.clearScheduledTimers();
			t.mock.timers.reset();
		}
	});

	it('re-arms a retry when a deferred flush finds an active cooldown but no timer', async (t) => {
		t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 2_000_000 });
		const store = createInMemorySyncDb('user-1');
		const engine = createSyncEngine({
			database: store.db,
			isOnline: () => true,
			isForceOffline: () => false,
			now: () => Date.now(),
			useCrossTabLock: false
		});
		await seedTwoQueues(engine);

		let failingCalls = 0;
		const failingFetch = (async () => {
			failingCalls += 1;
			return new Response('upstream error', { status: 503 });
		}) as typeof fetch;
		await engine.flushAll({ fetchFn: failingFetch });
		assert.equal(failingCalls, 2);
		// Simulate the timer being dropped while the backoff deadline remains.
		engine.clearScheduledTimers();

		const deferred = await engine.flushAll({ fetchFn: failingFetch });
		assert.equal(deferred.deferred, true);
		assert.equal(failingCalls, 2);

		const originalFetch = globalThis.fetch;
		let retryCalls = 0;
		globalThis.fetch = (async () => {
			retryCalls += 1;
			return new Response('{}', { status: 200 });
		}) as typeof fetch;
		try {
			// Both failures happened at the same instant -> 60s cooldown.
			t.mock.timers.tick(30_000);
			await drainMicrotasks();
			assert.equal(retryCalls, 0);
			t.mock.timers.tick(30_000);
			await drainMicrotasks();
			assert.equal(retryCalls, 2);
		} finally {
			globalThis.fetch = originalFetch;
			engine.clearScheduledTimers();
			t.mock.timers.reset();
		}
	});
});
