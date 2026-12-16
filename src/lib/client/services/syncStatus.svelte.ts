import { browser } from '$app/environment';
import { liveQuery } from 'dexie';
import { db } from '$lib/client/db';
import { getCurrentOwnerId, isMutationOwnedBy } from '$lib/client/db/syncState';
import { LAST_USER_SYNC_STORAGE_KEY, syncService } from './syncService';
import { formatSyncQueueItem, type SyncQueueItemView } from './syncQueueFormat';

export type SyncStateStatus = 'idle' | 'syncing' | 'error' | 'offline';
export type { SyncQueueItemView };
export { formatSyncQueueItem };

function readStoredLastSyncAt(): number | null {
	if (!browser || typeof localStorage === 'undefined') return null;
	try {
		const raw = Number(localStorage.getItem(LAST_USER_SYNC_STORAGE_KEY) ?? '');
		return Number.isFinite(raw) && raw > 0 ? raw : null;
	} catch {
		return null;
	}
}

class SyncStatusStore {
	status = $state<SyncStateStatus>('idle');
	pendingItems = $state.raw<SyncQueueItemView[]>([]);
	lastSyncedAt = $state<number | null>(readStoredLastSyncAt());
	lastError = $state<string | null>(null);
	isSyncing = $state(false);
	private initialized = false;

	get pendingCount(): number {
		return this.pendingItems.length;
	}

	init(): void {
		if (!browser || this.initialized) return;
		this.initialized = true;

		if (typeof navigator !== 'undefined' && !navigator.onLine) {
			this.status = 'offline';
		}

		window.addEventListener('online', () => {
			if (this.status === 'offline') this.status = 'idle';
		});
		window.addEventListener('offline', () => {
			this.status = 'offline';
		});
		window.addEventListener('hedgehog:user-data-synced', () => {
			this.lastSyncedAt = readStoredLastSyncAt() ?? Date.now();
			if (this.status === 'error') this.status = 'idle';
			this.lastError = null;
		});

		const observable = liveQuery(async () => {
			const [ownerId, allItems, chapters, volumes] = await Promise.all([
				getCurrentOwnerId(),
				db.syncQueue.orderBy('timestamp').reverse().toArray(),
				db.chapters.toArray(),
				db.volumes.toArray()
			]);
			const chapterTitles = new Map(
				chapters.map((c) => [c.id, `Гл. ${c.chapterNumber}. ${c.title}`])
			);
			const volumeTitles = new Map(volumes.map((v) => [v.id, v.title]));
			const owned = allItems.filter((item) => isMutationOwnedBy(item, ownerId));
			return owned
				.map((item) => formatSyncQueueItem(item, { chapterTitles, volumeTitles }))
				.filter((item): item is SyncQueueItemView => Boolean(item));
		});

		observable.subscribe({
			next: (items) => {
				this.pendingItems = items;
			},
			error: () => {
				// Ignore transient Dexie liveQuery teardown errors.
			}
		});
	}

	async syncNow(fetchFn: typeof fetch = fetch): Promise<{
		ok: boolean;
		pushed: number;
		pulled: boolean;
		error?: string;
	}> {
		if (!browser) return { ok: false, pushed: 0, pulled: false };
		if (typeof navigator !== 'undefined' && !navigator.onLine) {
			this.status = 'offline';
			return { ok: false, pushed: 0, pulled: false, error: 'Нет подключения к сети' };
		}
		if (this.isSyncing) return { ok: false, pushed: 0, pulled: false };

		this.isSyncing = true;
		this.status = 'syncing';
		this.lastError = null;
		let pushed = 0;

		try {
			const ownerId = await getCurrentOwnerId();
			if (!ownerId) {
				this.status = 'idle';
				return { ok: false, pushed: 0, pulled: false, error: 'Необходим вход в аккаунт' };
			}

			const beforeCount = this.pendingItems.length;
			const [
				{ likeService },
				{ progressSync },
				{ flushBookmarkQueue },
				{ historyService },
				{ listeningTracker },
				{ flushPreferencesQueue },
				{ broadcastProgressSync }
			] = await Promise.all([
				import('./likeService'),
				import('./progressSync.svelte'),
				import('./bookmarkSync'),
				import('./historyService.svelte'),
				import('./listeningTracker.svelte'),
				import('./preferencesSync'),
				import('./broadcastProgressSync')
			]);

			const likeRes = await likeService.syncLikesQueue(fetchFn).catch(() => ({ synced: 0 }));
			pushed += likeRes.synced;
			await progressSync.flushImmediately().catch(() => {});
			await progressSync.flushOfflineQueue().catch(() => {});
			const bmCount = await flushBookmarkQueue(fetchFn).catch(() => 0);
			pushed += bmCount;
			await historyService.flushHistoryQueue(fetchFn).catch(() => {});
			await listeningTracker.flush().catch(() => {});
			await listeningTracker.flushOfflineQueue().catch(() => {});
			const prefCount = await flushPreferencesQueue(fetchFn).catch(() => 0);
			pushed += prefCount;
			await broadcastProgressSync.flush().catch(() => {});

			const pullResult = await syncService.syncUserData(fetchFn, { forcePull: true });
			const afterCount = (await db.syncQueue.toArray()).filter((item) =>
				isMutationOwnedBy(item, ownerId)
			).length;
			pushed = Math.max(pushed, Math.max(0, beforeCount - afterCount));

			if (pullResult.status === 'error') {
				this.status = 'error';
				this.lastError = 'Сервер временно недоступен';
				return { ok: false, pushed, pulled: false, error: this.lastError };
			}
			if (pullResult.status === 'unauthenticated') {
				this.status = 'error';
				this.lastError = 'Сессия истекла';
				return { ok: false, pushed, pulled: false, error: this.lastError };
			}

			this.lastSyncedAt = readStoredLastSyncAt() ?? Date.now();
			this.status = 'idle';
			if (typeof window !== 'undefined') {
				window.dispatchEvent(new Event('hedgehog:user-data-synced'));
			}
			return {
				ok: true,
				pushed,
				pulled: pullResult.status === 'synced'
			};
		} catch (error) {
			this.status = 'error';
			this.lastError = error instanceof Error ? error.message : 'Ошибка синхронизации';
			return { ok: false, pushed, pulled: false, error: this.lastError };
		} finally {
			this.isSyncing = false;
		}
	}

	async removeQueueItem(id: number): Promise<void> {
		if (!browser) return;
		await db.syncQueue.delete(id);
	}

	async clearOwnedQueue(): Promise<void> {
		if (!browser) return;
		const ownerId = await getCurrentOwnerId();
		const all = await db.syncQueue.toArray();
		const ids = all
			.filter((item) => isMutationOwnedBy(item, ownerId))
			.map((item) => item.id)
			.filter((id): id is number => id !== undefined);
		if (ids.length > 0) await db.syncQueue.bulkDelete(ids);
	}
}

export const syncStatus = new SyncStatusStore();
