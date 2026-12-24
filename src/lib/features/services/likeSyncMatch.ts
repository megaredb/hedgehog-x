import type { SyncItem } from '$lib/features/offline-db';
import { isMutationOwnedBy } from '$lib/features/offline-db';
import { audioVersionKey, normalizeVersionId } from '$lib/entities/audio';

/** Owned queued LIKE_VOLUME/UNLIKE_VOLUME item for the given volume. */
export function isOwnedVolumeLike(
	item: SyncItem,
	ownerUserId: string | null,
	volumeId: string
): boolean {
	if (!isMutationOwnedBy(item, ownerUserId)) return false;
	const p = (item.payload || {}) as { volumeId?: string; id?: string };
	return (p.volumeId || p.id) === volumeId;
}

/** Owned queued LIKE_CHAPTER/UNLIKE_CHAPTER item for the given version key. */
export function isOwnedChapterLike(
	item: SyncItem,
	ownerUserId: string | null,
	key: string
): boolean {
	if (!isMutationOwnedBy(item, ownerUserId)) return false;
	const p = (item.payload || {}) as {
		chapterId?: string;
		id?: string;
		versionId?: string;
	};
	const cId = p.chapterId || p.id;
	if (!cId) return false;
	return audioVersionKey(cId, normalizeVersionId(p.versionId)) === key;
}
