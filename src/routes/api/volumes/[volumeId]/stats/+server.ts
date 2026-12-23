import { json } from '@sveltejs/kit';
import { count, eq, sum } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { chapterLikes, chapters, listeningSessions, volumes } from '$lib/server/db/schema';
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
	const [likeRows, [secondsRow]] = await Promise.all([
		db
			.select({
				chapterId: chapterLikes.chapterId,
				versionId: chapterLikes.versionId,
				count: count()
			})
			.from(chapterLikes)
			.innerJoin(chapters, eq(chapterLikes.chapterId, chapters.id))
			.where(eq(chapters.volumeId, volumeId))
			.groupBy(chapterLikes.chapterId, chapterLikes.versionId),
		db
			.select({ value: sum(listeningSessions.listenedSeconds) })
			.from(listeningSessions)
			.where(eq(listeningSessions.volumeId, volumeId))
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
		{ headers: { 'Cache-Control': 'public, max-age=5, stale-while-revalidate=30' } }
	);
};
