import { normalizeVersionId } from '$lib/entities/audio';

export interface BroadcastBookmarkItemScope {
	itemId: string | null;
	chapterId: string;
	versionId: string;
}

export interface BroadcastBookmarkLike {
	chapterId?: string | null;
	versionId?: string | null;
	broadcastItemId?: string | null;
}

/**
 * Host bookmarks are bound to a broadcast item (playlist snapshot) + version and a local offset.
 * Bookmarks created before broadcastItemId existed fall back to chapterId + versionId.
 */
export function bookmarkMatchesBroadcastItem(
	bookmark: BroadcastBookmarkLike,
	scope: BroadcastBookmarkItemScope
): boolean {
	const itemId =
		typeof bookmark.broadcastItemId === 'string' && bookmark.broadcastItemId.trim()
			? bookmark.broadcastItemId
			: null;
	if (itemId) {
		return (
			Boolean(scope.itemId) &&
			itemId === scope.itemId &&
			normalizeVersionId(bookmark.versionId) === normalizeVersionId(scope.versionId)
		);
	}
	return (
		typeof bookmark.chapterId === 'string' &&
		bookmark.chapterId === scope.chapterId &&
		normalizeVersionId(bookmark.versionId) === normalizeVersionId(scope.versionId)
	);
}

export function filterBookmarksForBroadcastItem<T extends BroadcastBookmarkLike>(
	bookmarks: readonly T[],
	scope: BroadcastBookmarkItemScope
): T[] {
	return bookmarks.filter((bookmark) => bookmarkMatchesBroadcastItem(bookmark, scope));
}
