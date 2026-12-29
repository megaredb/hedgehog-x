export const LEGACY_CLEANUP_KEY = 'hedgehog:legacy_nuxt_cleanup_v1';

export const LEGACY_LOCAL_STORAGE_KEYS = [
	'playerState',
	'downloadedChapters',
	'books-view-mode',
	'volumes-view-mode',
	'nuxt-color-mode'
] as const;

export const LEGACY_INDEXED_DB_NAME = 'AudioFiles';

export interface LegacyCleanupDeps {
	localStorage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
	indexedDB?: Pick<IDBFactory, 'deleteDatabase'>;
	serviceWorker?: {
		getRegistrations(): Promise<
			ReadonlyArray<{
				active?: { scriptURL?: string } | null;
				waiting?: { scriptURL?: string } | null;
				installing?: { scriptURL?: string } | null;
				unregister(): Promise<boolean>;
			}>
		>;
	};
}

function isCurrentAppServiceWorker(scriptURL: string | undefined): boolean {
	if (!scriptURL) return false;
	try {
		const url = new URL(scriptURL, 'https://localhost');
		return url.pathname === '/service-worker.js';
	} catch {
		return scriptURL.includes('/service-worker.js');
	}
}

/**
 * Removes state left over by the legacy Nuxt 3 frontend (`megaredb/hedgehog-frontend`)
 * once per origin so stale keys, IndexedDB audio blobs, or old service workers do
 * not linger in open-testing browsers.
 */
export async function runLegacyBrowserCleanup(deps?: LegacyCleanupDeps): Promise<boolean> {
	const storage =
		deps?.localStorage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
	if (storage) {
		try {
			if (storage.getItem(LEGACY_CLEANUP_KEY) === 'done') {
				return false;
			}
		} catch {
			return false;
		}
		for (const key of LEGACY_LOCAL_STORAGE_KEYS) {
			try {
				storage.removeItem(key);
			} catch {
				// Ignore storage access errors in restricted modes.
			}
		}
	}

	const idb = deps?.indexedDB ?? (typeof indexedDB !== 'undefined' ? indexedDB : undefined);
	if (idb) {
		try {
			await new Promise<void>((resolve) => {
				const req = idb.deleteDatabase(LEGACY_INDEXED_DB_NAME);
				let settled = false;
				const finish = () => {
					if (settled) return;
					settled = true;
					resolve();
				};
				req.onsuccess = finish;
				req.onerror = finish;
				req.onblocked = finish;
				setTimeout(finish, 1500);
			});
		} catch {
			// Ignore IndexedDB deletion errors.
		}
	}

	const swContainer =
		deps?.serviceWorker ??
		(typeof navigator !== 'undefined' && 'serviceWorker' in navigator
			? navigator.serviceWorker
			: undefined);
	if (swContainer) {
		try {
			const registrations = await swContainer.getRegistrations();
			for (const registration of registrations) {
				const scriptUrl =
					registration.active?.scriptURL ??
					registration.waiting?.scriptURL ??
					registration.installing?.scriptURL;
				// A registration that is still being created has no worker yet.
				// It is not a legacy Nuxt worker — unregistering it would race
				// with the current app's first service-worker install.
				if (scriptUrl && !isCurrentAppServiceWorker(scriptUrl)) {
					await registration.unregister().catch(() => false);
				}
			}
		} catch {
			// Ignore Service Worker lookup failures.
		}
	}

	if (storage) {
		try {
			storage.setItem(LEGACY_CLEANUP_KEY, 'done');
		} catch {
			// Ignore quota errors.
		}
	}
	return true;
}
