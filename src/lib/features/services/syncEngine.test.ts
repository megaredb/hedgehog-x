import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { OfflineBookmark, OfflineMeta, SyncItem } from '$lib/features/offline-db';
import { createSyncEngine, type SyncEngineDb } from '$lib/features/services/syncEngine';
import { parseRetryAfterMs } from '$lib/features/services/syncQueueCompaction';
import { mergePreferencesPatches } from '$lib/shared/settings/preferences';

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

	return {
		db,
		queue,
		bookmarks,
		setOwner(id: string | null) {
			if (id === null) meta.delete('syncOwner');
			else meta.set('syncOwner', { key: 'syncOwner', userId: id, updatedAt: Date.now() });
		}
	};
}

describe('syncEngine compaction and unified flush', () => {
	it('compacts hundreds of offline progress updates into 1 row per chapter+version and 1 POST', async () => {
		const store = createInMemorySyncDb('user-1');
		let online = false;
		let clock = 10_000;
		const engine = createSyncEngine({
			database: store.db,
			isOnline: () => online,
			isForceOffline: () => false,
			now: () => clock,
			useCrossTabLock: false
		});

		for (let i = 1; i <= 200; i++) {
			clock += 30_000;
			await engine.enqueueProgress(
				{
					chapterId: 'ch-1',
					versionId: 'default',
					progressSeconds: i * 10,
					isCompleted: i === 150,
					updatedAt: clock
				},
				'user-1'
			);
		}
		// Different audio version stays distinct
		await engine.enqueueProgress(
			{
				chapterId: 'ch-1',
				versionId: 'old',
				progressSeconds: 42,
				isCompleted: false,
				updatedAt: clock + 1
			},
			'user-1'
		);

		assert.equal(store.queue.size, 2);

		online = true;
		const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
		const res = await engine.flushUserMutations((async (url, init) => {
			calls.push({ url: String(url), body: JSON.parse(String(init?.body ?? '{}')) });
			return new Response(JSON.stringify({ success: true }), { status: 200 });
		}) as typeof fetch);

		assert.equal(calls.length, 1);
		assert.equal(calls[0].url, '/api/user/sync');
		assert.equal(res.synced, 2);
		assert.equal(store.queue.size, 0);

		const updates = calls[0].body.progressUpdates as Array<Record<string, unknown>>;
		assert.equal(updates.length, 2);
		const defaultUpdate = updates.find((u) => u.versionId === 'default');
		assert.equal(defaultUpdate?.progressSeconds, 2000);
		assert.equal(defaultUpdate?.isCompleted, true);
	});

	it('unpacks and compacts legacy array UPDATE_PROGRESS rows without losing chapters', async () => {
		const store = createInMemorySyncDb('user-1');
		await store.db.syncQueue.add({
			action: 'UPDATE_PROGRESS',
			payload: [
				{
					chapterId: 'ch-1',
					versionId: 'default',
					progressSeconds: 50,
					isCompleted: false,
					updatedAt: 100
				},
				{
					chapterId: 'ch-2',
					versionId: 'default',
					progressSeconds: 90,
					isCompleted: true,
					updatedAt: 100
				}
			],
			timestamp: 100,
			ownerUserId: 'user-1'
		});
		await store.db.syncQueue.add({
			action: 'UPDATE_PROGRESS',
			payload: [
				{
					chapterId: 'ch-1',
					versionId: 'default',
					progressSeconds: 120,
					isCompleted: false,
					updatedAt: 200
				}
			],
			timestamp: 200,
			ownerUserId: 'user-1'
		});

		const engine = createSyncEngine({
			database: store.db,
			isOnline: () => true,
			isForceOffline: () => false,
			useCrossTabLock: false
		});

		const sent: Array<Record<string, unknown>> = [];
		const res = await engine.flushUserMutations((async (_url, init) => {
			sent.push(JSON.parse(String(init?.body ?? '{}')));
			return new Response(JSON.stringify({ success: true }), { status: 200 });
		}) as typeof fetch);

		assert.equal(res.synced, 2);
		assert.equal(sent.length, 1);
		assert.equal(store.queue.size, 0);
		const updates = sent[0].progressUpdates as Array<Record<string, unknown>>;
		assert.equal(updates.find((u) => u.chapterId === 'ch-1')?.progressSeconds, 120);
		assert.equal(updates.find((u) => u.chapterId === 'ch-2')?.progressSeconds, 90);
	});

	it('collapses overlapping likes and cancels offline-created bookmarks on delete', async () => {
		const store = createInMemorySyncDb('user-1');
		const engine = createSyncEngine({
			database: store.db,
			isOnline: () => false,
			isForceOffline: () => false,
			useCrossTabLock: false
		});

		// Rapid like/unlike toggles -> 1 row with final state
		await engine.enqueueVolumeLike('vol-1', true, 'user-1');
		await engine.enqueueVolumeLike('vol-1', false, 'user-1');
		await engine.enqueueVolumeLike('vol-1', true, 'user-1');
		await engine.enqueueChapterLike('ch-1', 'default', true, 'user-1');
		await engine.enqueueChapterLike('ch-1', 'default', false, 'user-1');

		// Bookmark created offline, edited, then deleted -> cancels completely (0 rows!)
		await engine.enqueueBookmarkUpsert(
			{ id: 'bm-local', chapterId: 'ch-1', timestampSeconds: 10, note: 'v1' },
			'user-1',
			{ createdOffline: true }
		);
		await engine.enqueueBookmarkUpsert(
			{ id: 'bm-local', chapterId: 'ch-1', timestampSeconds: 20, note: 'v2' },
			'user-1'
		);
		const cancelRes = await engine.enqueueBookmarkDelete('bm-local', 'user-1');
		assert.equal(cancelRes.cancelled, true);

		// Already-synced bookmark edited then deleted -> keeps single REMOVE_BOOKMARK
		await engine.enqueueBookmarkUpsert(
			{ id: 'bm-server', chapterId: 'ch-1', timestampSeconds: 30, note: 'edit' },
			'user-1'
		);
		const keepDelRes = await engine.enqueueBookmarkDelete('bm-server', 'user-1');
		assert.equal(keepDelRes.cancelled, false);

		const items = await store.db.syncQueue.toArray();
		assert.equal(items.length, 3);
		assert.equal(items.find((i) => i.action === 'LIKE_VOLUME')?.action, 'LIKE_VOLUME');
		assert.equal(items.find((i) => i.action === 'UNLIKE_CHAPTER')?.action, 'UNLIKE_CHAPTER');
		assert.equal(items.find((i) => i.action === 'REMOVE_BOOKMARK')?.action, 'REMOVE_BOOKMARK');
	});

	it('merges preferences into 1 row while preserving per-field fieldTimestamps', async () => {
		const store = createInMemorySyncDb('user-1');
		let clock = 1000;
		const engine = createSyncEngine({
			database: store.db,
			isOnline: () => false,
			isForceOffline: () => false,
			now: () => clock,
			useCrossTabLock: false
		});

		await engine.enqueuePreferences({ theme: 'dark', updatedAt: 1000 }, 'user-1');
		clock = 5000;
		await engine.enqueuePreferences(
			{
				lastPlayerState: {
					chapterId: 'ch-1',
					versionId: 'default',
					currentTime: 99,
					updatedAt: 5000
				},
				updatedAt: 5000
			},
			'user-1'
		);

		assert.equal(store.queue.size, 1);
		const [row] = await store.db.syncQueue.toArray();
		const payload = row.payload as Record<string, unknown>;
		assert.equal(payload.theme, 'dark');
		assert.equal(payload.updatedAt, 5000);
		assert.deepEqual(payload.fieldTimestamps, {
			theme: 1000,
			lastPlayerState: 5000
		});

		// Verify out-of-order merge keeps newer value per field
		const merged = mergePreferencesPatches([
			{ theme: 'light', updatedAt: 3000 },
			{ theme: 'dark', seekStep: 30, updatedAt: 2000 }
		]);
		assert.equal(merged?.theme, 'light');
		assert.equal(merged?.seekStep, 30);
		assert.deepEqual(merged?.fieldTimestamps, { theme: 3000, seekStep: 2000 });
	});

	it('flushes mixed categories in a single POST /api/user/sync and reconciles bookmark IDs', async () => {
		const store = createInMemorySyncDb('user-1');
		await store.db.bookmarks!.put({
			id: 'bm-old',
			chapterId: 'ch-1',
			versionId: 'default',
			timestampSeconds: 50,
			endTimestampSeconds: null,
			note: 'hello',
			createdAt: 1000
		});

		const engine = createSyncEngine({
			database: store.db,
			isOnline: () => true,
			isForceOffline: () => false,
			useCrossTabLock: false
		});

		await engine.enqueueProgress(
			{
				chapterId: 'ch-1',
				versionId: 'default',
				progressSeconds: 100,
				isCompleted: false,
				updatedAt: 1000
			},
			'user-1'
		);
		await engine.enqueueHistory(
			{
				id: 'hist-1',
				chapterId: 'ch-1',
				versionId: 'default',
				startedAt: 900,
				endedAt: 1000,
				startPositionSeconds: 0,
				endPositionSeconds: 100,
				listenedSeconds: 100,
				isCompleted: false
			},
			'user-1'
		);
		await engine.enqueueVolumeLike('vol-1', true, 'user-1', { schedule: false });
		await engine.enqueueBookmarkUpsert(
			{ id: 'bm-old', chapterId: 'ch-1', timestampSeconds: 50, note: 'hello' },
			'user-1',
			{ createdOffline: true, schedule: false }
		);
		await engine.enqueuePreferences({ theme: 'light', updatedAt: 1000 }, 'user-1', {
			schedule: false
		});

		engine.clearScheduledTimers();

		const bodies: Array<Record<string, unknown>> = [];
		const res = await engine.flushUserMutations((async (_url, init) => {
			bodies.push(JSON.parse(String(init?.body ?? '{}')));
			return new Response(
				JSON.stringify({ success: true, bookmarkIdMap: { 'bm-old': 'bm-server-id' } }),
				{ status: 200 }
			);
		}) as typeof fetch);

		assert.equal(bodies.length, 1, 'all 5 mutation categories must combine into 1 POST');
		assert.equal(res.synced, 5);
		assert.equal(store.queue.size, 0);
		assert.equal(store.bookmarks.has('bm-old'), false);
		assert.equal(store.bookmarks.get('bm-server-id')?.note, 'hello');
	});

	it('preserves mid-flight mutations via CAS instead of deleting updated rows', async () => {
		const store = createInMemorySyncDb('user-1');
		let clock = 1000;
		const engine = createSyncEngine({
			database: store.db,
			isOnline: () => true,
			isForceOffline: () => false,
			now: () => clock,
			useCrossTabLock: false
		});

		await engine.enqueueProgress(
			{
				chapterId: 'ch-1',
				versionId: 'default',
				progressSeconds: 100,
				isCompleted: false,
				updatedAt: 1000
			},
			'user-1'
		);
		engine.clearScheduledTimers();

		await engine.flushUserMutations((async () => {
			// User seeks while POST is in flight!
			clock = 2000;
			await engine.enqueueProgress(
				{
					chapterId: 'ch-1',
					versionId: 'default',
					progressSeconds: 250,
					isCompleted: false,
					updatedAt: 2000
				},
				'user-1'
			);
			return new Response(JSON.stringify({ success: true }), { status: 200 });
		}) as typeof fetch);

		engine.clearScheduledTimers();
		assert.equal(store.queue.size, 1, 'row mutated mid-flight must NOT be deleted');
		const [remaining] = await store.db.syncQueue.toArray();
		assert.equal((remaining.payload as { progressSeconds: number }).progressSeconds, 250);
	});

	it('isolates permanent 4xx errors by category so valid mutations still succeed', async () => {
		const store = createInMemorySyncDb('user-1');
		const engine = createSyncEngine({
			database: store.db,
			isOnline: () => true,
			isForceOffline: () => false,
			useCrossTabLock: false
		});

		await engine.enqueueProgress(
			{
				chapterId: 'ch-1',
				versionId: 'default',
				progressSeconds: 100,
				isCompleted: false,
				updatedAt: 1000
			},
			'user-1'
		);
		await engine.enqueueVolumeLike('vol-bad', true, 'user-1', { schedule: false });
		engine.clearScheduledTimers();

		const res = await engine.flushUserMutations((async (_url, init) => {
			const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
			if (body.volumeLikeUpdates) {
				return new Response(JSON.stringify({ error: 'Invalid like' }), { status: 400 });
			}
			return new Response(JSON.stringify({ success: true }), { status: 200 });
		}) as typeof fetch);

		assert.equal(res.synced, 1, 'progress should still succeed after isolation');
		assert.equal(res.dropped, 1, 'only the bad category should be dropped');
		assert.equal(store.queue.size, 0);
	});

	it('coalesces LISTEN_SESSION chunks up to 300s and preserves mid-flight seconds via additive CAS', async () => {
		const store = createInMemorySyncDb(null); // Guest!
		let clock = 1000;
		const engine = createSyncEngine({
			database: store.db,
			isOnline: () => false,
			isForceOffline: () => false,
			now: () => clock,
			useCrossTabLock: false
		});

		// 11 ticks of 30s = 330s -> should coalesce into 2 rows: 300s + 30s
		for (let i = 0; i < 11; i++) {
			clock += 30_000;
			await engine.enqueueListenSession(
				{
					chapterId: 'ch-1',
					versionId: 'default',
					listenedSeconds: 30,
					startedAt: '2026-12-20T10:00:00.000Z',
					dateKey: '2026-12-20'
				},
				null,
				{ schedule: false }
			);
		}

		const rows = await store.db.syncQueue.toArray();
		assert.equal(rows.length, 2);
		assert.equal((rows[0].payload as { listenedSeconds: number }).listenedSeconds, 300);
		assert.equal((rows[1].payload as { listenedSeconds: number }).listenedSeconds, 30);

		// Flush while another 30s merges into the second row mid-flight
		const res = await engine.flushListenSessions((async () => {
			clock += 30_000;
			await engine.enqueueListenSession(
				{
					chapterId: 'ch-1',
					versionId: 'default',
					listenedSeconds: 30,
					startedAt: '2026-12-20T10:00:00.000Z',
					dateKey: '2026-12-20'
				},
				null,
				{ schedule: false }
			);
			return new Response(JSON.stringify({ success: true }), { status: 200 });
		}) as typeof fetch);

		assert.equal(res.synced, 2);
		const after = await store.db.syncQueue.toArray();
		assert.equal(after.length, 1);
		assert.equal((after[0].payload as { listenedSeconds: number }).listenedSeconds, 30);
	});

	it('persists and compacts broadcast progress and respects forceOffline + Retry-After backoff', async () => {
		const store = createInMemorySyncDb('user-1');
		let forceOffline = true;
		let clock = 10_000;
		const engine = createSyncEngine({
			database: store.db,
			isOnline: () => true,
			isForceOffline: () => forceOffline,
			now: () => clock,
			useCrossTabLock: false
		});

		assert.equal(engine.isNetworkAvailable(), false);
		await engine.enqueueBroadcastProgress(
			{
				broadcastId: 'bc-1',
				kind: 'replay',
				positionSeconds: 40,
				isCompleted: false,
				title: 'Стрим',
				updatedAt: 1000
			},
			'user-1'
		);
		await engine.enqueueBroadcastProgress(
			{
				broadcastId: 'bc-1',
				kind: 'replay',
				positionSeconds: 95,
				isCompleted: true,
				updatedAt: 2000
			},
			'user-1'
		);
		assert.equal(store.queue.size, 1);

		// While forceOffline is enabled, flush is deferred with default fetch
		forceOffline = false;
		let attempts = 0;
		const res429 = await engine.flushBroadcastProgress((async () => {
			attempts++;
			return new Response('rate limited', { status: 429, headers: { 'Retry-After': '45' } });
		}) as typeof fetch);
		assert.equal(res429.deferred, true);
		assert.equal(res429.status, 429);
		assert.equal(store.queue.size, 1);

		// Within cooldown window, automatic flush is skipped
		clock += 10_000;
		const skipped = await engine.flushBroadcastProgress((async () => {
			attempts++;
			return new Response('{}', { status: 200 });
		}) as typeof fetch);
		assert.equal(skipped.deferred, true);
		assert.equal(attempts, 1);

		// Manual flush with ignoreBackoff succeeds immediately
		const ok = await engine.flushBroadcastProgress(
			(async () => {
				attempts++;
				return new Response('{}', { status: 200 });
			}) as typeof fetch,
			{ ignoreBackoff: true }
		);
		engine.clearScheduledTimers();
		assert.equal(ok.synced, 1);
		assert.equal(attempts, 2);
		assert.equal(store.queue.size, 0);
	});

	it('parses Retry-After header seconds and HTTP dates', () => {
		assert.equal(parseRetryAfterMs('60', 1000), 60_000);
		assert.equal(parseRetryAfterMs('0', 1000), 0);
		assert.equal(parseRetryAfterMs(null, 1000), 0);
		const future = new Date(1_700_000_060_000).toUTCString();
		assert.equal(parseRetryAfterMs(future, 1_700_000_000_000), 60_000);
	});
	it('preserves weighted listening segments while coalescing LISTEN_SESSION chunks', async () => {
		const store = createInMemorySyncDb(null);
		let clock = 1000;
		const engine = createSyncEngine({
			database: store.db,
			isOnline: () => false,
			isForceOffline: () => false,
			now: () => clock,
			useCrossTabLock: false
		});
		await engine.enqueueListenSession(
			{
				chapterId: 'ch-segments',
				versionId: 'default',
				listenedSeconds: 30,
				startedAt: '2026-12-20T10:00:00.000Z',
				dateKey: '2026-12-20',
				segments: [{ startSeconds: 0, endSeconds: 30, weight: 1 }]
			},
			null,
			{ schedule: false }
		);
		clock += 30_000;
		await engine.enqueueListenSession(
			{
				chapterId: 'ch-segments',
				versionId: 'default',
				listenedSeconds: 30,
				startedAt: '2026-12-20T10:00:00.000Z',
				dateKey: '2026-12-20',
				segments: [{ startSeconds: 30, endSeconds: 60, weight: 2 }]
			},
			null,
			{ schedule: false }
		);
		const rows = await store.db.syncQueue.toArray();
		assert.equal(rows.length, 1);
		const payload = rows[0].payload as {
			listenedSeconds: number;
			segments?: Array<{ startSeconds: number; endSeconds: number; weight: number }>;
		};
		assert.equal(payload.listenedSeconds, 60);
		assert.deepEqual(payload.segments, [
			{ startSeconds: 0, endSeconds: 30, weight: 1 },
			{ startSeconds: 30, endSeconds: 60, weight: 2 }
		]);
		engine.clearScheduledTimers();
	});
});
