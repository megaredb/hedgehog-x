import { createHash } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { sharedClipViews, sharedClips } from '$lib/server/db/schema';

/** UTC day bucket for one-view-per-viewer-per-day dedupe. */
export function clipViewDayKey(now = new Date()): string {
	return now.toISOString().slice(0, 10);
}

/** One view per viewer per day: signed-in id, otherwise a short hash of IP + UA. */
export function buildClipViewerKey(
	userId: string | null | undefined,
	ip: string,
	ua: string
): string {
	if (userId) return `u:${userId}`.slice(0, 80);
	const digest = createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 40);
	return `a:${digest}`;
}

export interface RecordClipViewInput {
	clipId: string;
	viewerKey: string;
	now?: Date;
}

export interface RecordClipViewResult {
	counted: boolean;
	viewsCount: number;
}

/**
 * Records a view after the clip page is actually shown (POST, never from a GET load /
 * hover preload). The composite primary key (clip_id, viewer_key, viewed_on) makes it
 * idempotent; `shared_clips.views_count` is bumped in the same transaction only when a
 * new daily view row was inserted.
 */
export async function recordClipView({
	clipId,
	viewerKey,
	now = new Date()
}: RecordClipViewInput): Promise<RecordClipViewResult> {
	return db.transaction(async (tx) => {
		const inserted = await tx
			.insert(sharedClipViews)
			.values({ clipId, viewerKey, viewedOn: clipViewDayKey(now) })
			.onConflictDoNothing()
			.returning({ clipId: sharedClipViews.clipId });
		if (inserted.length > 0) {
			const [updated] = await tx
				.update(sharedClips)
				.set({ viewsCount: sql`${sharedClips.viewsCount} + 1` })
				.where(eq(sharedClips.id, clipId))
				.returning({ viewsCount: sharedClips.viewsCount });
			return { counted: true, viewsCount: updated?.viewsCount ?? 0 };
		}
		const [current] = await tx
			.select({ viewsCount: sharedClips.viewsCount })
			.from(sharedClips)
			.where(eq(sharedClips.id, clipId))
			.limit(1);
		return { counted: false, viewsCount: current?.viewsCount ?? 0 };
	});
}
