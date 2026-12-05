import { json } from '@sveltejs/kit';
import { count, eq, sum } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { chapterLikes, chapters, listeningSessions } from '$lib/server/db/schema';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const volumeId = params.volumeId;
	if (!volumeId) return json({ error: 'Not found' }, { status: 404 });
	const [[likesRow], [secondsRow]] = await Promise.all([
		db
			.select({ value: count() })
			.from(chapterLikes)
			.innerJoin(chapters, eq(chapterLikes.chapterId, chapters.id))
			.where(eq(chapters.volumeId, volumeId)),
		db
			.select({ value: sum(listeningSessions.listenedSeconds) })
			.from(listeningSessions)
			.where(eq(listeningSessions.volumeId, volumeId))
	]);
	return json(
		{
			likes: Number(likesRow?.value ?? 0),
			listenedSeconds: Number(secondsRow?.value ?? 0)
		},
		{ headers: { 'Cache-Control': 'public, max-age=5, stale-while-revalidate=30' } }
	);
};
