import test from 'node:test';
import assert from 'node:assert/strict';
import {
	LEGACY_CLEANUP_KEY,
	LEGACY_INDEXED_DB_NAME,
	LEGACY_LOCAL_STORAGE_KEYS,
	runLegacyBrowserCleanup
} from '$lib/app/legacy-cleanup';

test('cleans legacy Nuxt keys, AudioFiles DB, and foreign service workers once', async () => {
	const store = new Map<string, string>([
		['playerState', '{}'],
		['downloadedChapters', '[]'],
		['books-view-mode', 'grid'],
		['volumes-view-mode', 'list'],
		['nuxt-color-mode', 'dark'],
		['hedgehog:theme', 'dark']
	]);
	const deletedDbs: string[] = [];
	const unregistered: string[] = [];

	const storage = {
		getItem: (k: string) => store.get(k) ?? null,
		setItem: (k: string, v: string) => {
			store.set(k, v);
		},
		removeItem: (k: string) => {
			store.delete(k);
		}
	};

	const ran = await runLegacyBrowserCleanup({
		localStorage: storage,
		indexedDB: {
			deleteDatabase(name: string) {
				deletedDbs.push(name);
				const req = {
					onsuccess: null as null | (() => void),
					onerror: null as null | (() => void),
					onblocked: null as null | (() => void)
				};
				queueMicrotask(() => req.onsuccess?.());
				return req as unknown as IDBOpenDBRequest;
			}
		},
		serviceWorker: {
			async getRegistrations() {
				return [
					{
						active: { scriptURL: 'https://hedgehog-inc.one/service-worker.js?v=1' },
						async unregister() {
							unregistered.push('current');
							return true;
						}
					},
					{
						active: { scriptURL: 'https://hedgehog-inc.one/sw.js' },
						async unregister() {
							unregistered.push('legacy-sw');
							return true;
						}
					},
					{
						async unregister() {
							unregistered.push('still-installing');
							return true;
						}
					}
				];
			}
		}
	});

	assert.equal(ran, true);
	for (const key of LEGACY_LOCAL_STORAGE_KEYS) {
		assert.equal(store.has(key), false);
	}
	assert.equal(store.get('hedgehog:theme'), 'dark');
	assert.equal(store.get(LEGACY_CLEANUP_KEY), 'done');
	assert.deepEqual(deletedDbs, [LEGACY_INDEXED_DB_NAME]);
	assert.deepEqual(unregistered, ['legacy-sw']);

	// Second call is a fast no-op
	deletedDbs.length = 0;
	const ranAgain = await runLegacyBrowserCleanup({ localStorage: storage });
	assert.equal(ranAgain, false);
	assert.deepEqual(deletedDbs, []);
});
