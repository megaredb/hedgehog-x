import { json } from '@sveltejs/kit';
import { and, count, eq, sum } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { chapterLikes, chapters, listeningSessions, volumes } from '$lib/server/db/schema';
import { cacheHeaders } from '$lib/server/http-cache';
import { canViewVolume } from '$lib/server/volume-visibility';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const volumeId = params.volumeId;
	if (!volumeId) return json({ error: 'Not found' }, { status: 404 });
	const [volume] = await db
		.select({ published: volumes.published })
		.from(volumes)
		.where(eq(volumes.id, volumeId))
		.limit(1);
	if (!volume || !canViewVolume(locals.user, volume)) {
		return json({ error: 'Not found' }, { status: 404 });
	}
	// Aggregates only cover published chapters so the public response is identical
	// for guests and admins. Draft volumes stay visible to admins, but their
	// response must never be stored in a shared cache.
	const [likeRows, [secondsRow]] = await Promise.all([
		db
			.select({
				chapterId: chapterLikes.chapterId,
				versionId: chapterLikes.versionId,
				count: count()
			})
			.from(chapterLikes)
			.innerJoin(chapters, eq(chapterLikes.chapterId, chapters.id))
			.where(and(eq(chapters.volumeId, volumeId), eq(chapters.published, true)))
			.groupBy(chapterLikes.chapterId, chapterLikes.versionId),
		db
			.select({ value: sum(listeningSessions.listenedSeconds) })
			.from(listeningSessions)
			.innerJoin(chapters, eq(listeningSessions.chapterId, chapters.id))
			.where(and(eq(listeningSessions.volumeId, volumeId), eq(chapters.published, true)))
	]);
	return json(
		{
			likes: likeRows.reduce((sum, row) => sum + Number(row.count ?? 0), 0),
			chapterLikes: Object.fromEntries(
				likeRows.map((row) => [
					row.versionId === 'default' ? row.chapterId : `${row.chapterId}::${row.versionId}`,
					Number(row.count ?? 0)
				])
			),
			listenedSeconds: Number(secondsRow?.value ?? 0)
		},
		{
			headers: cacheHeaders(volume.published ? 'publicShort' : 'privateNoStore')
		}
	);
};
