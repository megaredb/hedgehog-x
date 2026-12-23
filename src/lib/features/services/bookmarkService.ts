import { db, type OfflineBookmark } from '$lib/features/offline-db';
import { getCurrentOwnerId } from '$lib/features/offline-db/syncState';
import { syncEngine } from '$lib/features/services/syncEngine';

function normalizeEndTimestamp(start: number, end?: number | null): number | null {
	if (end == null || !Number.isFinite(end)) return null;
	const floored = Math.floor(end);
	return floored > start ? floored : null;
}

export const bookmarkService = {
	/**
	 * Creates a new bookmark locally and enqueues a compacted upsert (marked
	 * createdOffline so deleting it before first sync cancels both rows).
	 */
	async addBookmark(params: {
		chapterId: string;
		versionId?: string;
		timestampSeconds: number;
		endTimestampSeconds?: number | null;
		note?: string;
		broadcastId?: string;
		broadcastItemId?: string | null;
		broadcastTitle?: string;
		broadcastBookTitle?: string;
		broadcastVolumeTitle?: string;
		broadcastCoverUrl?: string;
		broadcastHref?: string;
	}): Promise<OfflineBookmark> {
		const timestampSeconds = Math.max(0, Math.floor(params.timestampSeconds));
		const bookmark: OfflineBookmark = {
			id: crypto.randomUUID(),
			chapterId: params.chapterId,
			versionId: params.versionId ?? 'default',
			timestampSeconds,
			endTimestampSeconds: normalizeEndTimestamp(timestampSeconds, params.endTimestampSeconds),
			note: params.note?.trim() || '',
			createdAt: Date.now(),
			...(params.broadcastId
				? {
						broadcastId: params.broadcastId,
						broadcastTitle: params.broadcastTitle,
						broadcastBookTitle: params.broadcastBookTitle,
						broadcastVolumeTitle: params.broadcastVolumeTitle,
						broadcastCoverUrl: params.broadcastCoverUrl,
						broadcastHref: params.broadcastHref
					}
				: {}),
			...(params.broadcastItemId ? { broadcastItemId: params.broadcastItemId } : {})
		};

		await db.bookmarks.put(bookmark);
		const ownerUserId = await getCurrentOwnerId();
		await syncEngine.enqueueBookmarkUpsert(bookmark, ownerUserId, { createdOffline: true });
		return bookmark;
	},

	/**
	 * Updates an existing bookmark locally and compacts into syncQueue.
	 */
	async updateBookmark(
		id: string,
		params: {
			timestampSeconds: number;
			endTimestampSeconds?: number | null;
			note?: string;
			broadcastItemId?: string | null;
		}
	): Promise<OfflineBookmark | null> {
		const existing = await db.bookmarks.get(id);
		if (!existing) return null;
		const timestampSeconds = Math.max(0, Math.floor(params.timestampSeconds));
		const updated: OfflineBookmark = {
			...existing,
			timestampSeconds,
			endTimestampSeconds: normalizeEndTimestamp(timestampSeconds, params.endTimestampSeconds),
			note: params.note?.trim() || '',
			...(params.broadcastItemId !== undefined
				? { broadcastItemId: params.broadcastItemId || null }
				: {})
		};
		await db.bookmarks.put(updated);
		const ownerUserId = await getCurrentOwnerId();
		await syncEngine.enqueueBookmarkUpsert(updated, ownerUserId);
		return updated;
	},

	/**
	 * Deletes a bookmark locally and queues deletion (or cancels an unsynced offline add).
	 */
	async deleteBookmark(id: string): Promise<void> {
		await db.bookmarks.delete(id);
		const ownerUserId = await getCurrentOwnerId();
		await syncEngine.enqueueBookmarkDelete(id, ownerUserId);
	}
};
