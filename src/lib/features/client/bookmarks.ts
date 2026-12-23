import { strings } from '$lib/shared/constants';
import type {
	BookmarkClipTarget,
	SharedClipsController
} from '$lib/features/services/clipService.svelte';
import { bookmarkService } from '$lib/features/services/bookmarkService';

export interface BookmarkEditPayload {
	timestampSeconds: number;
	endTimestampSeconds: number | null;
	note: string;
}

/** Date label shared by bookmark lists (ru-RU, short month). */
export function formatBookmarkDate(timestamp: number): string {
	if (!timestamp) return '';
	return new Date(timestamp).toLocaleDateString('ru-RU', {
		day: 'numeric',
		month: 'short',
		year: 'numeric'
	});
}

/** Cover alt text shared by bookmark rows. */
export function bookmarkCoverAlt(item: {
	volume?: { title?: string | null };
	chapter?: { title?: string | null };
	broadcastId?: string | null;
}): string {
	const title = item.volume?.title || item.chapter?.title;
	if (title) return strings.books.coverAlt(title);
	if (item.broadcastId) return strings.books.coverAltBroadcastFallback;
	return strings.books.coverAltChapterFallback;
}

/**
 * Updates a bookmark locally and keeps an already shared clip in sync.
 * Shared by the volume bookmarks tab and the /bookmarks page.
 */
export async function saveBookmarkEdit(params: {
	bookmark: { id: string };
	payload: BookmarkEditPayload;
	previousTarget: BookmarkClipTarget | null;
	clips: Pick<SharedClipsController, 'syncEdited'>;
}): Promise<void> {
	const { bookmark, payload, previousTarget, clips } = params;
	await bookmarkService.updateBookmark(bookmark.id, {
		timestampSeconds: payload.timestampSeconds,
		endTimestampSeconds: payload.endTimestampSeconds,
		note: payload.note
	});

	if (previousTarget) {
		await clips.syncEdited(previousTarget, {
			...previousTarget,
			timestampSeconds: payload.timestampSeconds,
			endTimestampSeconds: payload.endTimestampSeconds,
			note: payload.note
		});
	}
}

/**
 * Deletes a bookmark locally and removes its public shared link, if any.
 */
export async function deleteBookmarkWithClip(params: {
	bookmark: { id: string };
	clipTarget: BookmarkClipTarget | null;
	clips: Pick<SharedClipsController, 'deleteForTarget'>;
}): Promise<void> {
	const { bookmark, clipTarget, clips } = params;
	await bookmarkService.deleteBookmark(bookmark.id);
	await clips.deleteForTarget(clipTarget);
}
