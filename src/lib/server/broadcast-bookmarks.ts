import { and, asc, eq, inArray, isNull, or } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { bookmarks } from '$lib/server/db/schema';
import { normalizeVersionId } from '$lib/entities/audio/audio-version';
import {
	filterBookmarksForBroadcastItem,
	type BroadcastBookmarkItemScope
} from '$lib/entities/broadcast/bookmarks';
import { getBroadcastTimelineItems, type BroadcastState } from '$lib/entities/broadcast/domain';

export interface BroadcastHostBookmarkRow {
	id: string;
	chapterId: string;
	versionId: string;
	broadcastItemId: string | null;
	timestampSeconds: number;
	endTimestampSeconds: number | null;
	note: string | null;
}

const bookmarkColumns = {
	id: bookmarks.id,
	chapterId: bookmarks.chapterId,
	versionId: bookmarks.versionId,
	broadcastItemId: bookmarks.broadcastItemId,
	timestampSeconds: bookmarks.timestampSeconds,
	endTimestampSeconds: bookmarks.endTimestampSeconds,
	note: bookmarks.note
};

export function currentBroadcastBookmarkScope(
	state: Pick<BroadcastState, 'items' | 'currentItemId' | 'chapterId' | 'versionId'>
): BroadcastBookmarkItemScope {
	const item =
		state.items.find((candidate) => candidate.id === state.currentItemId) ?? state.items[0] ?? null;
	if (!item) {
		return {
			itemId: state.currentItemId ?? null,
			chapterId: state.chapterId,
			versionId: normalizeVersionId(state.versionId)
		};
	}
	return {
		itemId: item.id || state.currentItemId || null,
		chapterId: item.chapterId,
		versionId: normalizeVersionId(item.versionId)
	};
}

/**
 * Host bookmarks for exactly one broadcast item (+ version). Bookmarks created before
 * broadcastItemId existed fall back to chapterId + versionId. Never returns other items of
 * the same chapter.
 */
export async function listHostBookmarksForBroadcastItem(
	state: Pick<
		BroadcastState,
		'id' | 'hostUserId' | 'items' | 'currentItemId' | 'chapterId' | 'versionId'
	>,
	scope: BroadcastBookmarkItemScope = currentBroadcastBookmarkScope(state)
): Promise<BroadcastHostBookmarkRow[]> {
	if (!state.hostUserId) return [];
	const legacyFallback = and(
		isNull(bookmarks.broadcastItemId),
		eq(bookmarks.chapterId, scope.chapterId),
		eq(bookmarks.versionId, scope.versionId)
	);
	const itemBinding = scope.itemId
		? and(eq(bookmarks.broadcastItemId, scope.itemId), eq(bookmarks.versionId, scope.versionId))
		: undefined;
	return db
		.select(bookmarkColumns)
		.from(bookmarks)
		.where(
			and(
				eq(bookmarks.userId, state.hostUserId),
				itemBinding ? or(itemBinding, legacyFallback) : legacyFallback
			)
		)
		.orderBy(asc(bookmarks.timestampSeconds));
}

/** Host bookmarks grouped by broadcast item for replay track metadata. */
export async function listHostBookmarksForBroadcastItems(
	state: BroadcastState
): Promise<Record<string, BroadcastHostBookmarkRow[]>> {
	const items = getBroadcastTimelineItems(state);
	const result: Record<string, BroadcastHostBookmarkRow[]> = {};
	for (const item of items) result[item.id] = [];
	if (!state.hostUserId || items.length === 0) return result;
	const chapterIds = [...new Set(items.map((item) => item.chapterId))];
	const rows = await db
		.select(bookmarkColumns)
		.from(bookmarks)
		.where(and(eq(bookmarks.userId, state.hostUserId), inArray(bookmarks.chapterId, chapterIds)))
		.orderBy(asc(bookmarks.timestampSeconds));
	for (const item of items) {
		const scope: BroadcastBookmarkItemScope = {
			itemId: item.id || null,
			chapterId: item.chapterId,
			versionId: normalizeVersionId(item.versionId)
		};
		result[item.id] = filterBookmarksForBroadcastItem(rows, scope);
	}
	return result;
}
