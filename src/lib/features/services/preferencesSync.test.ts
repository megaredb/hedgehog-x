import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createPreferencesSync } from '$lib/features/services/preferencesSync';
import type { OfflineMeta, SyncItem } from '$lib/features/offline-db';

function createMockDb(ownerUserId: string | null) {
	let nextId = 1;
	const queue = new Map<number, SyncItem>();
	const meta = new Map<string, OfflineMeta>();
	if (ownerUserId !== null) {
		meta.set('syncOwner', { key: 'syncOwner', userId: ownerUserId, updatedAt: Date.now() });
	}
	return {
		items: queue,
		setOwner(id: string | null) {
			if (id === null) meta.delete('syncOwner');
			else meta.set('syncOwner', { key: 'syncOwner', userId: id, updatedAt: Date.now() });
		},
		db: {
			meta: {
				async get(key: string) {
					return meta.get(key);
				}
			},
			syncQueue: {
				async add(item: SyncItem) {
					const id = nextId++;
					queue.set(id, { ...item, id });
					return id;
				},
				where() {
					return {
						equals(action: string) {
							return {
								async toArray() {
									return [...queue.values()].filter((item) => item.action === action);
								}
							};
						}
					};
				},
				async bulkDelete(ids: number[]) {
					for (const id of ids) queue.delete(id);
				}
			}
		}
	};
}

describe('preferencesSync service', () => {
	const originalWindow = globalThis.window;
	const originalNavigator = globalThis.navigator;

	beforeEach(() => {
		// @ts-expect-error test mock
		globalThis.window = {};
		Object.defineProperty(globalThis, 'navigator', {
			value: { onLine: true },
			configurable: true
		});
	});

	afterEach(() => {
		globalThis.window = originalWindow;
		if (originalNavigator) {
			Object.defineProperty(globalThis, 'navigator', {
				value: originalNavigator,
				configurable: true
			});
		}
	});

	it('enqueues owned preference updates, coalesces and flushes via /api/user/sync', async () => {
		const mock = createMockDb('user-1');
		const svc = createPreferencesSync(mock.db);

		await svc.enqueuePreferencesUpdate({ theme: 'light', updatedAt: 1000 });
		await svc.enqueuePreferencesUpdate({ seekStep: 30, theme: 'dark', updatedAt: 2000 });
		assert.equal(mock.items.size, 2);

		const postedBodies: Array<Record<string, unknown>> = [];
		const count = await svc.flushPreferencesQueue((async (_url, init) => {
			postedBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
			return new Response(JSON.stringify({ success: true }), { status: 200 });
		}) as typeof fetch);

		assert.equal(count, 2);
		assert.equal(mock.items.size, 0);
		assert.deepEqual(postedBodies[0]?.preferencesUpdate, {
			theme: 'dark',
			seekStep: 30,
			updatedAt: 2000
		});
		svc.clearPendingTimer();
	});

	it('respects owner isolation and does not flush guest or another account queue', async () => {
		const mock = createMockDb('user-A');
		const svc = createPreferencesSync(mock.db);
		await svc.enqueuePreferencesUpdate({ theme: 'light' });

		// Switch owner to user-B: user-A item must not be flushed under user-B.
		mock.setOwner('user-B');
		let called = false;
		const count = await svc.flushPreferencesQueue((async () => {
			called = true;
			return new Response('{}', { status: 200 });
		}) as typeof fetch);

		assert.equal(called, false);
		assert.equal(count, 0);
		assert.equal(mock.items.size, 1);
		svc.clearPendingTimer();
	});

	it('applies remote preferences unless local UPDATE_PREFERENCES mutations are pending', async () => {
		const mock = createMockDb('user-1');
		const applied: string[] = [];
		const svc = createPreferencesSync(mock.db, {
			applyTheme: (t) => {
				applied.push(`theme:${t}`);
			},
			applySidebarCollapsed: (c) => {
				applied.push(`sidebar:${c}`);
			},
			applyReduceMotion: (m) => {
				applied.push(`motion:${m}`);
			},
			applyAudioPreferences: (a) => {
				applied.push(`audio:${a.seekStep}:${a.volume}`);
			}
		});

		await svc.enqueuePreferencesUpdate({ theme: 'light' });
		const skipped = await svc.applyRemotePreferences({
			theme: 'dark',
			sidebarCollapsed: true,
			seekStep: 15,
			volume: 0.75
		});
		assert.equal(skipped, false);
		assert.deepEqual(applied, []);

		mock.items.clear();
		const appliedNow = await svc.applyRemotePreferences({
			theme: 'light',
			sidebarCollapsed: true,
			reduceMotion: true,
			seekStep: 15,
			volume: 0.75
		});
		assert.equal(appliedNow, true);
		assert.deepEqual(applied, ['theme:light', 'sidebar:true', 'motion:true', 'audio:15:0.75']);
		svc.clearPendingTimer();
	});

	it('normalizes and applies lastPlayerState across subdomains', async () => {
		const mock = createMockDb('user-1');
		const restored: Array<{ chapterId: string; versionId: string; currentTime: number }> = [];
		const svc = createPreferencesSync(mock.db, {
			applyLastPlayerState: (s) => {
				restored.push({
					chapterId: s.chapterId,
					versionId: s.versionId,
					currentTime: s.currentTime
				});
			}
		});

		await svc.enqueuePreferencesUpdate({
			lastPlayerState: {
				chapterId: 'ch-1',
				versionId: 'old',
				currentTime: 123,
				updatedAt: 5000
			}
		});
		assert.equal(mock.items.size, 1);
		mock.items.clear();

		await svc.applyRemotePreferences({
			lastPlayerState: {
				chapterId: 'ch-2',
				versionId: 'default',
				currentTime: 456,
				updatedAt: 6000
			}
		});
		assert.deepEqual(restored, [{ chapterId: 'ch-2', versionId: 'default', currentTime: 456 }]);
		svc.clearPendingTimer();
	});

	it('applies remote notification categories for cross-device sync', async () => {
		const mock = createMockDb('user-1');
		const applied: Array<Record<string, boolean>> = [];
		const svc = createPreferencesSync(mock.db, {
			applyNotificationPreferences: (prefs) => {
				applied.push({ ...prefs });
			}
		});
		await svc.applyRemotePreferences({
			chapterNotifications: false,
			paymentNotifications: true,
			telegramQuiet: true
		});
		assert.deepEqual(applied, [
			{ chapterNotifications: false, paymentNotifications: true, telegramQuiet: true }
		]);
	});
});
