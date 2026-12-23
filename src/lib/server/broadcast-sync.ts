import { and, asc, eq, inArray, isNotNull, isNull, lte, or } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcasts } from '$lib/server/db/schema';
import { syncBroadcast } from '$lib/server/broadcast-state';

export const BROADCAST_SYNC_BATCH_LIMIT = 100;
const MAX_BROADCAST_SYNC_BATCH = 500;

export interface SyncDueBroadcastsOptions {
	now?: Date;
	limit?: number;
	/** Restrict to specific broadcasts (still filtered by due state). */
	ids?: string[];
}

export interface SyncDueBroadcastsResult {
	synced: number;
	broadcastIds: string[];
}

/**
 * Explicit/batch lazy-state sync for a cron job or the admin «обновить статусы» action.
 * NEVER call from a GET load: syncBroadcast may start/end a broadcast, publish its
 * chapters, write timeline segments and send notifications.
 * Selects only broadcasts that can still change: not ended and either already started
 * or due by scheduledStartAt with autoStart enabled.
 */
export async function syncDueBroadcasts(
	options: SyncDueBroadcastsOptions = {}
): Promise<SyncDueBroadcastsResult> {
	const now = options.now ?? new Date();
	const requestedLimit = Number.isFinite(options.limit) ? Math.trunc(options.limit as number) : 0;
	const limit = Math.max(
		1,
		Math.min(
			requestedLimit > 0 ? requestedLimit : BROADCAST_SYNC_BATCH_LIMIT,
			MAX_BROADCAST_SYNC_BATCH
		)
	);
	const due = or(
		isNotNull(broadcasts.startedAt),
		and(eq(broadcasts.autoStart, true), lte(broadcasts.scheduledStartAt, now))
	);
	const conditions = [isNull(broadcasts.endedAt), due];
	if (options.ids && options.ids.length > 0) {
		conditions.push(inArray(broadcasts.id, options.ids.slice(0, limit)));
	}
	const rows = await db
		.select({ id: broadcasts.id })
		.from(broadcasts)
		.where(and(...conditions))
		.orderBy(asc(broadcasts.scheduledStartAt), asc(broadcasts.id))
		.limit(limit);
	const broadcastIds: string[] = [];
	for (const row of rows) {
		const state = await syncBroadcast(row.id, now);
		if (state) broadcastIds.push(row.id);
	}
	return { synced: broadcastIds.length, broadcastIds };
}
