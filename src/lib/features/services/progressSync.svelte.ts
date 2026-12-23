import { db } from '$lib/features/offline-db';
import { getCurrentOwnerId, isMutationOwnedBy } from '$lib/features/offline-db/syncState';
import { normalizeVersionId } from '$lib/entities/audio';
import { syncEngine } from '$lib/features/services/syncEngine';

class ProgressSyncService {
	private pendingOwner: string | null = null;
	private enqueueChain: Promise<void> = Promise.resolve();

	/**
	 * Records playback progress directly into the compacted syncQueue (1 row per
	 * chapter+version) and schedules a batched playback-tier flush.
	 * Capturing owner at record time ensures guest progress is never tagged with
	 * a later account.
	 */
	recordProgress(
		chapterId: string,
		progressSeconds: number,
		isCompleted = false,
		versionId = 'default'
	): void {
		const updatedAt = Date.now();
		const normalizedVersion = normalizeVersionId(versionId);
		const ownerPromise = getCurrentOwnerId();

		const next = this.enqueueChain.then(async () => {
			const ownerUserId = await ownerPromise;
			this.pendingOwner = ownerUserId;
			await syncEngine.enqueueProgress(
				{
					chapterId,
					versionId: normalizedVersion,
					progressSeconds,
					isCompleted,
					updatedAt
				},
				ownerUserId
			);
		});
		this.enqueueChain = next.catch(() => {});
	}

	/** Waits for any in-flight recordProgress writes to finish entering syncQueue. */
	async awaitPendingEnqueues(): Promise<void> {
		await this.enqueueChain;
	}

	/**
	 * Flushes queued progress (and any co-pending user mutations) immediately.
	 */
	async flushImmediately(options: { keepalive?: boolean } = {}): Promise<void> {
		await this.enqueueChain;
		await syncEngine.flushAll({
			keepalive: options.keepalive ?? true,
			includeBroadcastProgress: false,
			includeListenSessions: false
		});
	}

	/**
	 * Flushes enqueued offline progress updates for the current owner.
	 */
	async flushOfflineQueue(fetchFn: typeof fetch = fetch): Promise<void> {
		await this.enqueueChain;
		await syncEngine.flushUserMutations(fetchFn);
	}

	/**
	 * Deletes server progress and the local queue for the current owner.
	 * Guest/expired sessions fall back to clearing only local progress.
	 */
	async clearAllProgress(): Promise<boolean> {
		try {
			await this.enqueueChain;
			const ownerUserId = await getCurrentOwnerId();
			const res = await fetch('/api/user/progress/clear', { method: 'POST' });
			if (!res.ok && res.status !== 401) return false;

			await db.progress.clear();
			const queued = (
				await db.syncQueue.where('action').equals('UPDATE_PROGRESS').toArray()
			).filter((item) => isMutationOwnedBy(item, ownerUserId));
			const ids = queued.map((item) => item.id).filter((id): id is number => id !== undefined);
			if (ids.length > 0) await db.syncQueue.bulkDelete(ids);
			this.clearPending();
			return true;
		} catch {
			return false;
		}
	}

	/** Clears transient state on logout/session reset. */
	clearPending(): void {
		this.pendingOwner = null;
		syncEngine.clearScheduledTimers();
	}

	get pendingOwnerUserId(): string | null {
		return this.pendingOwner;
	}
}

export const progressSync = new ProgressSyncService();
