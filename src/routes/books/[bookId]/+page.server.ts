import { error } from '@sveltejs/kit';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { bookmarks, books, chapters, volumeLikes, volumes } from '$lib/server/db/schema';
import { filterVisibleVolumes } from '$lib/server/volume-visibility';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	const [book] = await db.select().from(books).where(eq(books.id, params.bookId)).limit(1);
	if (!book) throw error(404, 'Книга не найдена');
	const volumeRows = await db
		.select()
		.from(volumes)
		.where(eq(volumes.bookId, book.id))
		.orderBy(asc(volumes.sortOrder), asc(volumes.volumeNumber));
	const visibleVolumes = filterVisibleVolumes(locals.user, volumeRows);
	const volumeIds = visibleVolumes.map((volume) => volume.id);
	const volumeStats: Record<
		string,
		{ chapterCount: number; likesCount: number; bookmarksCount: number; durationSeconds: number }
	> = {};
	if (volumeIds.length > 0) {
		const [chapterRows, likeRows, bookmarkRows] = await Promise.all([
			db
				.select({
					volumeId: chapters.volumeId,
					chapterCount: sql<number>`count(distinct coalesce(${chapters.parentChapterId}, ${chapters.id}))::int`,
					durationSeconds: sql<number>`coalesce(sum(${chapters.durationSeconds}), 0)::float8`
				})
				.from(chapters)
				.where(and(inArray(chapters.volumeId, volumeIds), eq(chapters.published, true)))
				.groupBy(chapters.volumeId),
			db
				.select({
					volumeId: volumeLikes.volumeId,
					likesCount: sql<number>`count(*)::int`
				})
				.from(volumeLikes)
				.where(inArray(volumeLikes.volumeId, volumeIds))
				.groupBy(volumeLikes.volumeId),
			db
				.select({
					volumeId: chapters.volumeId,
					bookmarksCount: sql<number>`count(*)::int`
				})
				.from(bookmarks)
				.innerJoin(chapters, eq(bookmarks.chapterId, chapters.id))
				.where(inArray(chapters.volumeId, volumeIds))
				.groupBy(chapters.volumeId)
		]);
		for (const volume of visibleVolumes) {
			volumeStats[volume.id] = {
				chapterCount: 0,
				likesCount: 0,
				bookmarksCount: 0,
				durationSeconds: 0
			};
		}
		for (const row of chapterRows) {
			volumeStats[row.volumeId].chapterCount = Number(row.chapterCount ?? 0);
			volumeStats[row.volumeId].durationSeconds = Number(row.durationSeconds ?? 0);
		}
		for (const row of likeRows) volumeStats[row.volumeId].likesCount = Number(row.likesCount ?? 0);
		for (const row of bookmarkRows)
			volumeStats[row.volumeId].bookmarksCount = Number(row.bookmarksCount ?? 0);
	}
	return { bookId: params.bookId, book, volumes: visibleVolumes, volumeStats };
};
