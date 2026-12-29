import { browser } from '$app/environment';
import { db, type OfflineHistoryEntry } from '$lib/features/offline-db';
import { getCurrentOwnerId } from '$lib/features/offline-db';
import {
	HISTORY_SESSION_MERGE_WINDOW_MS,
	shouldContinueHistorySession
} from '$lib/features/services/historyPolicy';
import { syncEngine } from '$lib/features/services/syncEngine';

export { HISTORY_SESSION_MERGE_WINDOW_MS, shouldContinueHistorySession };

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
		broadcastItemId?: string;
		broadcastItemTitle?: string;
	};
}

class HistoryService {
	private activeSession: OfflineHistoryEntry | null = null;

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
		if (broadcastId) {
			// One history record per replay: server broadcast_progress is hydrated under
			// "broadcast:<id>", so reuse that canonical row instead of creating a duplicate.
			if (!entry || entry.broadcastId !== broadcastId) {
				const canonical = await db.history.get('broadcast:' + broadcastId);
				entry = canonical?.broadcastId === broadcastId ? canonical : null;
				if (!entry) {
					const rows = await db.history
						.filter((item) => item.broadcastId === broadcastId)
						.toArray();
					entry = rows.sort((a, b) => b.endedAt - a.endedAt)[0] ?? null;
				}
			}
			if (entry && !shouldContinueHistorySession(entry, chapterId, versionId, broadcastId, now)) {
				entry = null;
			}
		} else if (!shouldContinueHistorySession(entry, chapterId, versionId, broadcastId, now)) {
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
				...params.broadcast,
				...(broadcastId ? { chapterId, versionId } : {}),
				endedAt: now,
				endPositionSeconds: positionSeconds,
				listenedSeconds: entry.listenedSeconds + deltaSeconds,
				isCompleted: entry.isCompleted || isCompleted
			};
		} else {
			const id = broadcastId
				? 'broadcast:' + broadcastId
				: typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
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
			await syncEngine.enqueueHistory(
				{
					id: entry.id,
					chapterId: entry.chapterId,
					versionId: entry.versionId ?? 'default',
					startedAt: entry.startedAt,
					endedAt: entry.endedAt,
					startPositionSeconds: entry.startPositionSeconds,
					endPositionSeconds: entry.endPositionSeconds,
					listenedSeconds: entry.listenedSeconds,
					isCompleted: entry.isCompleted
				},
				ownerUserId
			);
		}

		return entry;
	}

	async flushHistoryQueue(fetchFn: typeof fetch = fetch): Promise<void> {
		if (!browser) return;
		await syncEngine.flushUserMutations(fetchFn);
	}

	async clearAllHistory(fetchFn: typeof fetch = fetch): Promise<boolean> {
		if (!browser) return false;
		const ownerUserId = await getCurrentOwnerId();
		if (ownerUserId) {
			if (!syncEngine.isNetworkAvailable()) return false;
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
		this.activeSession = null;
	}

	/** Restore the single replay history row after an undone replay seek. */
	async restoreReplayHistory(
		broadcastId: string,
		snapshot: OfflineHistoryEntry | null
	): Promise<void> {
		if (!browser) return;
		const id = 'broadcast:' + broadcastId;
		if (snapshot) {
			await db.history.put(snapshot);
			this.activeSession = snapshot;
		} else {
			await db.history.delete(id);
			if (this.activeSession?.broadcastId === broadcastId) this.activeSession = null;
		}
	}
}

export const historyService = new HistoryService();
