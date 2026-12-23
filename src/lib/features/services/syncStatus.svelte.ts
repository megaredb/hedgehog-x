import { browser } from '$app/environment';
import { liveQuery } from 'dexie';
import { db } from '$lib/features/offline-db';
import { getCurrentOwnerId, isMutationOwnedBy } from '$lib/features/offline-db/syncState';
import { LAST_USER_SYNC_STORAGE_KEY, syncService } from '$lib/features/services/syncService';
import { syncEngine } from '$lib/features/services/syncEngine';
import {
	formatSyncQueueItem,
	HEADER_BADGE_DELAY_MS,
	shouldShowHeaderBadge,
	type SyncQueueItemView,
	type SyncStateStatus
} from '$lib/features/services/syncQueueFormat';

export type { SyncStateStatus, SyncQueueItemView };
export { formatSyncQueueItem, HEADER_BADGE_DELAY_MS, shouldShowHeaderBadge };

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
	private badgeClock = $state(Date.now());
	private badgeTimer: ReturnType<typeof setTimeout> | null = null;
	private initialized = false;

	get pendingCount(): number {
		return this.pendingItems.length;
	}

	get showHeaderBadge(): boolean {
		return shouldShowHeaderBadge({
			status: this.status,
			isSyncing: this.isSyncing,
			pendingItems: this.pendingItems,
			now: this.badgeClock
		});
	}

	get headerBadgeCount(): number {
		return this.showHeaderBadge ? this.pendingItems.length : 0;
	}

	private scheduleBadgeCheck(): void {
		if (this.badgeTimer) {
			clearTimeout(this.badgeTimer);
			this.badgeTimer = null;
		}
		if (!browser || this.pendingItems.length === 0 || this.status === 'offline') return;
		const now = Date.now();
		this.badgeClock = now;
		const oldest = this.pendingItems.reduce(
			(min, item) => Math.min(min, item.timestamp),
			Number.POSITIVE_INFINITY
		);
		if (!Number.isFinite(oldest)) return;
		const waitMs = HEADER_BADGE_DELAY_MS - (now - oldest);
		if (waitMs > 0) {
			this.badgeTimer = setTimeout(() => {
				this.badgeTimer = null;
				this.badgeClock = Date.now();
			}, waitMs + 50);
		}
	}

	private syncConnectionStatus(): void {
		if (!syncEngine.isNetworkAvailable()) {
			this.status = 'offline';
		} else if (this.status === 'offline') {
			this.status = 'idle';
		}
		this.scheduleBadgeCheck();
	}

	init(): void {
		if (!browser || this.initialized) return;
		this.initialized = true;

		this.syncConnectionStatus();

		window.addEventListener('online', () => this.syncConnectionStatus());
		window.addEventListener('offline', () => this.syncConnectionStatus());
		window.addEventListener('hedgehog:force-offline-change', () => this.syncConnectionStatus());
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
				this.scheduleBadgeCheck();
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
		if (!syncEngine.isNetworkAvailable() && fetchFn === fetch) {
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
			const [{ progressSync }, { listeningTracker }, { broadcastProgressSync }] = await Promise.all(
				[
					import('$lib/features/services/progressSync.svelte'),
					import('$lib/features/services/listeningTracker.svelte'),
					import('$lib/features/services/broadcastProgressSync')
				]
			);

			await listeningTracker.flush().catch(() => {});
			await Promise.allSettled([
				progressSync.awaitPendingEnqueues(),
				broadcastProgressSync.awaitPendingEnqueues()
			]);
			const flushResult = await syncEngine
				.flushAll({ fetchFn, ignoreBackoff: true })
				.catch(() => ({ synced: 0, dropped: 0, deferred: true }));
			pushed = flushResult.synced;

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
			if (pullResult.status === 'offline') {
				this.status = 'offline';
				return { ok: false, pushed, pulled: false, error: 'Нет подключения к сети' };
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
			this.scheduleBadgeCheck();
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
