import { json } from '@sveltejs/kit';
import { count, eq, sum } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { chapterLikes, chapters, listeningSessions } from '$lib/server/db/schema';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const volumeId = params.volumeId;
	if (!volumeId) return json({ error: 'Not found' }, { status: 404 });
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
