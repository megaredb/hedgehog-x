import { and, eq, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcastProgress } from '$lib/server/db/schema';

export interface StoredBroadcastProgress {
	positionSeconds: number;
	kind: 'live' | 'replay';
	isCompleted: boolean;
	updatedAt: Date;
}

export async function loadBroadcastProgress(
	userId: string,
	broadcastId: string
): Promise<StoredBroadcastProgress | null> {
	const [row] = await db
		.select({
			positionSeconds: broadcastProgress.positionSeconds,
			kind: broadcastProgress.kind,
			isCompleted: broadcastProgress.isCompleted,
			updatedAt: broadcastProgress.updatedAt
		})
		.from(broadcastProgress)
		.where(
			and(eq(broadcastProgress.userId, userId), eq(broadcastProgress.broadcastId, broadcastId))
		)
		.limit(1);
	if (!row) return null;
	return { ...row, kind: row.kind === 'live' ? 'live' : 'replay' };
}

/** Upsert progress: last-write-wins for replay so seeking backwards and re-watching work. */
export async function saveBroadcastProgress(params: {
	userId: string;
	broadcastId: string;
	kind: 'live' | 'replay';
	positionSeconds: number;
	isCompleted: boolean;
}): Promise<void> {
	const now = new Date();
	await db
		.insert(broadcastProgress)
		.values({
			userId: params.userId,
			broadcastId: params.broadcastId,
			kind: params.kind,
			positionSeconds: params.positionSeconds,
			isCompleted: params.isCompleted,
			updatedAt: now
		})
		.onConflictDoUpdate({
			target: [broadcastProgress.userId, broadcastProgress.broadcastId],
			set:
				params.kind === 'replay'
					? {
							kind: params.kind,
							positionSeconds: params.positionSeconds,
							isCompleted: params.isCompleted,
							updatedAt: now
						}
					: {
							kind: params.kind,
							positionSeconds: sql`GREATEST(${broadcastProgress.positionSeconds}, ${params.positionSeconds})`,
							isCompleted: sql`${broadcastProgress.isCompleted} OR ${params.isCompleted}`,
							updatedAt: now
						}
		});
}
