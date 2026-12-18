import { browser } from '$app/environment';
import { db, type OfflineHistoryEntry } from '$lib/client/db';
import { getCurrentOwnerId, isMutationOwnedBy } from '$lib/client/db/syncState';
import { createLogger } from '$lib/logger';
import { HISTORY_SESSION_MERGE_WINDOW_MS, shouldContinueHistorySession } from './historyPolicy';

export { HISTORY_SESSION_MERGE_WINDOW_MS, shouldContinueHistorySession };

const log = createLogger('HistoryService');
const MAX_BATCH = 100;
const ONLINE_FLUSH_DEBOUNCE_MS = 30_000;

export interface RecordHistoryParams {
	chapterId: string;
	versionId?: string;
	positionSeconds: number;
	deltaSeconds?: number;
	isCompleted?: boolean;
	now?: number;
	broadcast?: {
		broadcastId: string;
		broadcastLive?: boolean;
		broadcastTitle?: string;
		broadcastBookTitle?: string;
		broadcastVolumeTitle?: string;
		broadcastCoverUrl?: string;
		broadcastHref?: string;
		broadcastDurationSeconds?: number;
	};
}

class HistoryService {
	private activeSession: OfflineHistoryEntry | null = null;
	private flushPromise: Promise<void> | null = null;
	private flushTimer: ReturnType<typeof setTimeout> | null = null;

	constructor() {
		if (browser && typeof window !== 'undefined') {
			window.addEventListener('online', () => {
				void this.flushHistoryQueue();
			});
		}
	}

	private scheduleFlush(): void {
		if (!browser || typeof navigator === 'undefined' || !navigator.onLine) return;
		if (this.flushTimer) return;
		this.flushTimer = setTimeout(() => {
			this.flushTimer = null;
			void this.flushHistoryQueue();
		}, ONLINE_FLUSH_DEBOUNCE_MS);
	}

	async recordPlayback(params: RecordHistoryParams): Promise<OfflineHistoryEntry | null> {
		if (!browser) return null;
		const now = params.now ?? Date.now();
		const chapterId = params.chapterId;
		const versionId = params.versionId || 'default';
		const positionSeconds = Math.max(0, Math.floor(params.positionSeconds));
		const deltaSeconds = Math.max(0, Math.floor(params.deltaSeconds ?? 0));
		const isCompleted = Boolean(params.isCompleted);
		const broadcastId = params.broadcast?.broadcastId;

		let entry = this.activeSession;
		if (!shouldContinueHistorySession(entry, chapterId, versionId, broadcastId, now)) {
			// Check Dexie for the most recent entry (e.g. after a page reload within 30 min).
			const latest = await db.history.orderBy('endedAt').reverse().first();
			if (latest && shouldContinueHistorySession(latest, chapterId, versionId, broadcastId, now)) {
				entry = latest;
			} else {
				entry = null;
			}
		}

		if (entry) {
			entry = {
				...entry,
				endedAt: now,
				endPositionSeconds: positionSeconds,
				listenedSeconds: entry.listenedSeconds + deltaSeconds,
				isCompleted: entry.isCompleted || isCompleted
			};
		} else {
			const id =
				typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
					? crypto.randomUUID()
					: `${now}-${Math.random().toString(36).slice(2, 10)}`;
			entry = {
				id,
				chapterId,
				versionId,
				startedAt: now,
				endedAt: now,
				startPositionSeconds: positionSeconds,
				endPositionSeconds: positionSeconds,
				listenedSeconds: deltaSeconds,
				isCompleted,
				...(params.broadcast ? params.broadcast : {})
			};
		}

		this.activeSession = entry;
		await db.history.put(entry);

		// Only chapter history syncs to listening_history; broadcasts have their own table.
		if (!broadcastId) {
			const ownerUserId = await getCurrentOwnerId();
			const queued = await db.syncQueue.where('action').equals('UPSERT_HISTORY').toArray();
			const existing = queued.find(
				(item) =>
					isMutationOwnedBy(item, ownerUserId) &&
					(item.payload as { id?: string } | null)?.id === entry.id
			);
			const payload = {
				id: entry.id,
				chapterId: entry.chapterId,
				versionId: entry.versionId ?? 'default',
				startedAt: entry.startedAt,
				endedAt: entry.endedAt,
				startPositionSeconds: entry.startPositionSeconds,
				endPositionSeconds: entry.endPositionSeconds,
				listenedSeconds: entry.listenedSeconds,
				isCompleted: entry.isCompleted
			};
			if (existing?.id != null) {
				await db.syncQueue.update(existing.id, { payload, timestamp: now });
			} else {
				await db.syncQueue.add({
					action: 'UPSERT_HISTORY',
					payload,
					timestamp: now,
					ownerUserId
				});
			}
			if (ownerUserId) this.scheduleFlush();
		}

		return entry;
	}

	async flushHistoryQueue(fetchFn: typeof fetch = fetch): Promise<void> {
		if (this.flushTimer) {
			clearTimeout(this.flushTimer);
			this.flushTimer = null;
		}
		if (!browser || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
		if (this.flushPromise) return this.flushPromise;

		this.flushPromise = this.performFlush(fetchFn).finally(() => {
			this.flushPromise = null;
		});
		return this.flushPromise;
	}

	private async performFlush(fetchFn: typeof fetch): Promise<void> {
		const ownerUserId = await getCurrentOwnerId();
		if (!ownerUserId) return;

		const queued = (await db.syncQueue.where('action').equals('UPSERT_HISTORY').toArray()).filter(
			(item) => isMutationOwnedBy(item, ownerUserId)
		);
		if (queued.length === 0) return;

		for (let offset = 0; offset < queued.length; offset += MAX_BATCH) {
			const chunk = queued.slice(offset, offset + MAX_BATCH);
			const historyUpdates = chunk.map((item) => item.payload);
			try {
				const res = await fetchFn('/api/user/sync', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ historyUpdates })
				});
				if (res.ok) {
					const ids = chunk.map((item) => item.id).filter((id): id is number => id != null);
					if (ids.length > 0) await db.syncQueue.bulkDelete(ids);
				} else if (res.status === 401 || res.status === 429 || res.status >= 500) {
					log.warn(`History sync deferred (HTTP ${res.status})`);
					return;
				} else {
					const ids = chunk.map((item) => item.id).filter((id): id is number => id != null);
					if (ids.length > 0) await db.syncQueue.bulkDelete(ids);
				}
			} catch (err) {
				log.debug('History sync skipped while offline', err);
				return;
			}
		}
	}

	async clearAllHistory(fetchFn: typeof fetch = fetch): Promise<boolean> {
		if (!browser) return false;
		const ownerUserId = await getCurrentOwnerId();
		if (ownerUserId) {
			if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
			try {
				const res = await fetchFn('/api/user/history/clear', { method: 'POST' });
				if (!res.ok && res.status !== 401) return false;
			} catch {
				return false;
			}
		}
		this.activeSession = null;
		await db.history.clear();
		await db.syncQueue.where('action').equals('UPSERT_HISTORY').delete();
		return true;
	}

	resetActiveSession(): void {
		if (this.flushTimer) {
			clearTimeout(this.flushTimer);
			this.flushTimer = null;
		}
		this.activeSession = null;
	}
}

export const historyService = new HistoryService();
