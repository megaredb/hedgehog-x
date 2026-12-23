import { db, type SyncItem } from '$lib/features/offline-db';
import { getOwnerIdFrom, isMutationOwnedBy } from '$lib/features/offline-db/syncState';
import { audioVersionKey, normalizeVersionId } from '$lib/entities/audio';
import { createLogger } from '$lib/shared/lib/logger';
import { syncEngine } from '$lib/features/services/syncEngine';
import {
	MAX_SYNC_BATCH,
	compactUserQueueItems,
	nextMonotonicTimestamp
} from '$lib/features/services/syncQueueCompaction';

const log = createLogger('LikeService');

export interface LikeToggleResult {
	liked: boolean;
	likesCount: number;
}

export interface LikeSyncResult {
	synced: number;
	status?: number;
	error?: string;
}

export function createLikeService(database = db) {
	const isDefaultDb = database === db;
	let isSyncing = false;

	async function resolveOwner(): Promise<string | null> {
		return getOwnerIdFrom(database);
	}

	async function enqueueCompactedVolumeLike(
		volumeId: string,
		liked: boolean,
		ownerUserId: string | null
	): Promise<void> {
		if (isDefaultDb) {
			await syncEngine.enqueueVolumeLike(volumeId, liked, ownerUserId);
			return;
		}
		const action: SyncItem['action'] = liked ? 'LIKE_VOLUME' : 'UNLIKE_VOLUME';
		const payload = { id: volumeId, volumeId };
		const now = Date.now();
		const existing = (
			await database.syncQueue.where('action').anyOf(['LIKE_VOLUME', 'UNLIKE_VOLUME']).toArray()
		).filter((item) => {
			if (!isMutationOwnedBy(item, ownerUserId)) return false;
			const p = (item.payload || {}) as { volumeId?: string; id?: string };
			return (p.volumeId || p.id) === volumeId;
		});
		const [first, ...rest] = existing;
		if (first?.id !== undefined) {
			await database.syncQueue.update(first.id, {
				action,
				payload,
				timestamp: nextMonotonicTimestamp(now, first.timestamp)
			});
			for (const dup of rest) {
				if (dup.id !== undefined) await database.syncQueue.delete(dup.id);
			}
		} else {
			await database.syncQueue.add({ action, payload, timestamp: now, ownerUserId } as SyncItem);
		}
	}

	async function enqueueCompactedChapterLike(
		chapterId: string,
		versionId: string,
		liked: boolean,
		ownerUserId: string | null
	): Promise<void> {
		if (isDefaultDb) {
			await syncEngine.enqueueChapterLike(chapterId, versionId, liked, ownerUserId);
			return;
		}
		const normalizedVersion = normalizeVersionId(versionId);
		const key = audioVersionKey(chapterId, normalizedVersion);
		const action: SyncItem['action'] = liked ? 'LIKE_CHAPTER' : 'UNLIKE_CHAPTER';
		const payload = { id: key, chapterId, versionId: normalizedVersion };
		const now = Date.now();
		const existing = (
			await database.syncQueue.where('action').anyOf(['LIKE_CHAPTER', 'UNLIKE_CHAPTER']).toArray()
		).filter((item) => {
			if (!isMutationOwnedBy(item, ownerUserId)) return false;
			const p = (item.payload || {}) as {
				chapterId?: string;
				id?: string;
				versionId?: string;
			};
			const cId = p.chapterId || p.id;
			if (!cId) return false;
			return audioVersionKey(cId, normalizeVersionId(p.versionId)) === key;
		});
		const [first, ...rest] = existing;
		if (first?.id !== undefined) {
			await database.syncQueue.update(first.id, {
				action,
				payload,
				timestamp: nextMonotonicTimestamp(now, first.timestamp)
			});
			for (const dup of rest) {
				if (dup.id !== undefined) await database.syncQueue.delete(dup.id);
			}
		} else {
			await database.syncQueue.add({ action, payload, timestamp: now, ownerUserId } as SyncItem);
		}
	}

	return {
		/**
		 * Optimistically toggles like status for a volume in local Dexie storage,
		 * updates the likes count, and writes a compacted mutation into syncQueue.
		 */
		async toggleVolumeLike(
			volumeId: string,
			currentCount?: number,
			fetchFn: typeof fetch = fetch
		): Promise<LikeToggleResult> {
			const existing = await database.volumeLikes.get(volumeId);
			const isCurrentlyLiked = !!existing;
			const targetLiked = !isCurrentlyLiked;
			const ownerUserId = await resolveOwner();

			const vol = await database.volumes.get(volumeId);
			const baseCount = vol?.likesCount ?? currentCount ?? (isCurrentlyLiked ? 1 : 0);
			const newLikesCount = targetLiked ? baseCount + 1 : Math.max(0, baseCount - 1);

			if (targetLiked) {
				await database.volumeLikes.put({
					volumeId,
					createdAt: Date.now()
				});
			} else {
				await database.volumeLikes.delete(volumeId);
			}
			if (vol) {
				await database.volumes.update(volumeId, { likesCount: newLikesCount });
			}

			await enqueueCompactedVolumeLike(volumeId, targetLiked, ownerUserId);

			if (!isDefaultDb && ownerUserId && typeof navigator !== 'undefined' && navigator.onLine) {
				this.syncLikesQueue(fetchFn).catch((err) => {
					log.warn('Background volume like sync failed:', err);
				});
			}

			return { liked: targetLiked, likesCount: newLikesCount };
		},

		/**
		 * Optimistically toggles like status for a chapter in local Dexie storage,
		 * updates the likes count, and writes a compacted mutation into syncQueue.
		 */
		async toggleChapterLike(
			chapterId: string,
			currentCount?: number,
			versionId = 'default',
			fetchFn: typeof fetch = fetch
		): Promise<LikeToggleResult> {
			const normalizedVersion = normalizeVersionId(versionId);
			const key = audioVersionKey(chapterId, normalizedVersion);
			const existing = await database.chapterLikes.get(key);
			const isCurrentlyLiked = !!existing;
			const targetLiked = !isCurrentlyLiked;
			const ownerUserId = await resolveOwner();

			const ch =
				normalizedVersion === 'default' ? await database.chapters.get(chapterId) : undefined;
			const baseCount = currentCount ?? ch?.likesCount ?? (isCurrentlyLiked ? 1 : 0);
			const newLikesCount = targetLiked ? baseCount + 1 : Math.max(0, baseCount - 1);

			if (targetLiked) {
				await database.chapterLikes.put({
					chapterId: key,
					baseChapterId: chapterId,
					versionId: normalizedVersion,
					createdAt: Date.now()
				});
			} else {
				await database.chapterLikes.delete(key);
			}
			if (ch) {
				await database.chapters.update(chapterId, { likesCount: newLikesCount });
			}

			await enqueueCompactedChapterLike(chapterId, normalizedVersion, targetLiked, ownerUserId);

			if (!isDefaultDb && ownerUserId && typeof navigator !== 'undefined' && navigator.onLine) {
				this.syncLikesQueue(fetchFn).catch((err) => {
					log.warn('Background chapter like sync failed:', err);
				});
			}

			return { liked: targetLiked, likesCount: newLikesCount };
		},

		/**
		 * Flushes queued like/unlike mutations via the unified syncEngine (default DB)
		 * or compacted batches (injected test DB).
		 */
		async syncLikesQueue(fetchFn: typeof fetch = fetch): Promise<LikeSyncResult> {
			if (isDefaultDb) {
				const res = await syncEngine.flushUserMutations(fetchFn);
				return { synced: res.synced, status: res.status, error: res.error };
			}

			if (isSyncing) return { synced: 0 };
			isSyncing = true;

			try {
				const likeActions = [
					'LIKE_VOLUME',
					'UNLIKE_VOLUME',
					'LIKE_CHAPTER',
					'UNLIKE_CHAPTER'
				] as const;
				const ownerUserId = await resolveOwner();
				const items = (
					await database.syncQueue
						.where('action')
						.anyOf([...likeActions])
						.toArray()
				).filter((item) => isMutationOwnedBy(item, ownerUserId));

				if (items.length === 0) return { synced: 0 };

				const compacted = compactUserQueueItems(items);
				for (const ref of compacted.dropRefs) {
					await database.syncQueue.delete(ref.id);
				}

				const combined = [
					...compacted.volumeLikes.map((entry) => ({
						kind: 'volume' as const,
						update: entry.update,
						ids: entry.refs.map((r) => r.id)
					})),
					...compacted.chapterLikes.map((entry) => ({
						kind: 'chapter' as const,
						update: entry.update,
						ids: entry.refs.map((r) => r.id)
					}))
				];

				if (combined.length === 0) return { synced: compacted.dropRefs.length };

				let totalSynced = compacted.dropRefs.length;
				for (let i = 0; i < combined.length; i += MAX_SYNC_BATCH) {
					const chunk = combined.slice(i, i + MAX_SYNC_BATCH);
					const volumeLikeUpdates = chunk
						.filter((entry) => entry.kind === 'volume')
						.map((entry) => entry.update);
					const chapterLikeUpdates = chunk
						.filter((entry) => entry.kind === 'chapter')
						.map((entry) => entry.update);
					const chunkIds = chunk.flatMap((entry) => entry.ids);

					const res = await fetchFn('/api/user/sync', {
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({
							volumeLikeUpdates,
							chapterLikeUpdates
						})
					});

					if (res.ok) {
						for (const id of chunkIds) {
							await database.syncQueue.delete(id);
						}
						totalSynced += chunk.length;
					} else if (
						res.status >= 400 &&
						res.status < 500 &&
						res.status !== 401 &&
						res.status !== 429
					) {
						log.warn(`Dropping invalid likes batch after HTTP ${res.status}.`);
						for (const id of chunkIds) {
							await database.syncQueue.delete(id);
						}
						continue;
					} else {
						log.warn(`Sync likes queue failed with status ${res.status}`);
						return { synced: totalSynced, status: res.status };
					}
				}

				return { synced: totalSynced };
			} catch (err) {
				const message = err instanceof Error ? err.message : String(err);
				log.warn('Failed to sync likes queue (offline or network error):', message);
				return { synced: 0, error: message };
			} finally {
				isSyncing = false;
			}
		},

		async isVolumeLiked(volumeId: string): Promise<boolean> {
			const record = await database.volumeLikes.get(volumeId);
			return !!record;
		},

		async isChapterLiked(chapterId: string, versionId = 'default'): Promise<boolean> {
			const record = await database.chapterLikes.get(audioVersionKey(chapterId, versionId));
			return !!record;
		},

		async getVolumeLikesCount(volumeId: string): Promise<number> {
			const vol = await database.volumes.get(volumeId);
			return vol?.likesCount ?? 0;
		},

		async getChapterLikesCount(chapterId: string, versionId = 'default'): Promise<number> {
			if (versionId !== 'default') return 0;
			const ch = await database.chapters.get(chapterId);
			return ch?.likesCount ?? 0;
		}
	};
}

export const likeService = createLikeService(db);
