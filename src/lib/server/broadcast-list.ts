import { and, eq, exists, ilike, or, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcastItems, broadcasts } from '$lib/server/db/schema';
import type { BroadcastState } from '$lib/entities/broadcast/domain';
import type { BroadcastListItemSnapshot } from '$lib/entities/broadcast/list';

/**
 * Ordered snapshot of broadcast_items for one broadcast, aggregated inside a scalar
 * subquery so a list selection keeps exactly one row per broadcast.
 */
export const broadcastItemSnapshotsSql = sql<BroadcastListItemSnapshot[]>`coalesce((
	select json_agg(json_build_object(
		'id', bi.id,
		'position', bi.position,
		'chapterId', bi.chapter_id,
		'versionId', bi.version_id,
		'title', bi.title,
		'chapterNumber', bi.chapter_number,
		'volumeId', bi.volume_id,
		'volumeTitle', bi.volume_title,
		'bookId', bi.book_id,
		'bookTitle', bi.book_title,
		'durationSeconds', bi.duration_seconds
	) order by bi.position asc, bi.created_at asc, bi.id asc)
	from broadcast_items bi
	where bi.broadcast_id = broadcasts.id
), '[]'::json)`;

/** Matches the broadcast title and book/volume/chapter snapshots of all its items. */
export function broadcastSearchCondition(pattern: string) {
	const itemMatch = or(
		ilike(broadcastItems.title, pattern),
		ilike(broadcastItems.volumeTitle, pattern),
		ilike(broadcastItems.bookTitle, pattern)
	);
	return or(
		ilike(broadcasts.title, pattern),
		exists(
			db
				.select({ matched: sql`1` })
				.from(broadcastItems)
				.where(and(eq(broadcastItems.broadcastId, broadcasts.id), itemMatch))
		)
	);
}

type BroadcastSyncState = Pick<
	BroadcastState,
	| 'startedAt'
	| 'endedAt'
	| 'publishedAt'
	| 'playbackPositionSeconds'
	| 'playbackUpdatedAt'
	| 'playbackPlaying'
> & { currentItemId?: string | null };

type BroadcastSyncRow = {
	startedAt: Date | null;
	endedAt: Date | null;
	publishedAt: Date | null;
	playbackPositionSeconds: number | null;
	playbackUpdatedAt: Date | null;
	playbackPlaying: boolean;
	currentItemId: string | null;
};

/** Merges only lazy-sync state so list aggregates computed from items are preserved. */
export function applyBroadcastSyncState<T extends BroadcastSyncRow>(
	row: T,
	state: BroadcastSyncState | null
): T {
	if (!state) return row;
	return {
		...row,
		startedAt: state.startedAt,
		endedAt: state.endedAt,
		publishedAt: state.publishedAt,
		playbackPositionSeconds: state.playbackPositionSeconds,
		playbackUpdatedAt: state.playbackUpdatedAt,
		playbackPlaying: state.playbackPlaying,
		currentItemId: state.currentItemId === undefined ? row.currentItemId : state.currentItemId
	};
}

/** BroadcastState projection for broadcastKind(): total program duration is used for status. */
export function broadcastListKindState(
	row: object,
	items: readonly BroadcastListItemSnapshot[],
	currentItemId: string | null | undefined,
	durationSeconds: number
): BroadcastState {
	return {
		...row,
		items,
		currentItemId: currentItemId ?? null,
		durationSeconds,
		programDurationSeconds: durationSeconds
	} as unknown as BroadcastState;
}
