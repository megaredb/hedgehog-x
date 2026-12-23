import { and, eq, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { listeningHeatmapBuckets, listeningSessions } from '$lib/server/db/schema';
import {
	MOST_REPLAYED_BUCKET_COUNT,
	MOST_REPLAYED_MIN_SESSIONS,
	normalizeMostReplayedScores
} from '$lib/entities/analytics/most-replayed';

export interface MostReplayedResult {
	buckets: number[] | null;
	sessionCount: number;
}

export async function getMostReplayed(
	chapterId: string,
	versionId: string
): Promise<MostReplayedResult> {
	const [[sessionRow], rows] = await Promise.all([
		db
			.select({ count: sql<number>`count(*)::int` })
			.from(listeningSessions)
			.where(
				and(
					eq(listeningSessions.chapterId, chapterId),
					eq(listeningSessions.versionId, versionId),
					eq(listeningSessions.hasHeatmapData, true)
				)
			),
		db
			.select({ bucket: listeningHeatmapBuckets.bucket, weight: listeningHeatmapBuckets.weight })
			.from(listeningHeatmapBuckets)
			.where(
				and(
					eq(listeningHeatmapBuckets.chapterId, chapterId),
					eq(listeningHeatmapBuckets.versionId, versionId)
				)
			)
	]);
	const sessionCount = Number(sessionRow?.count ?? 0);
	if (sessionCount < MOST_REPLAYED_MIN_SESSIONS) return { buckets: null, sessionCount };
	const weights = Array.from({ length: MOST_REPLAYED_BUCKET_COUNT }, () => 0);
	for (const row of rows) {
		const bucket = Number(row.bucket);
		if (Number.isInteger(bucket) && bucket >= 0 && bucket < MOST_REPLAYED_BUCKET_COUNT) {
			weights[bucket] = Number(row.weight) || 0;
		}
	}
	const buckets = normalizeMostReplayedScores(weights);
	return { buckets, sessionCount };
}
