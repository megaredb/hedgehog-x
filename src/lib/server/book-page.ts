import { error, type ServerLoadEvent } from '@sveltejs/kit';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	bookmarks,
	books,
	chapterLikes,
	chapterMoments,
	chapters,
	illustrations,
	volumes
} from '$lib/server/db';
import { filterVisibleVolumes } from '$lib/server/volume-visibility';

export const load = async ({ params, locals }: ServerLoadEvent<{ bookId: string }>) => {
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
		{
			chapterCount: number;
			likesCount: number;
			bookmarksCount: number;
			illustrationsCount: number;
			momentsCount: number;
			durationSeconds: number;
			startYear: number | null;
		}
	> = {};
	if (volumeIds.length > 0) {
		const [chapterRows, likeRows, bookmarkRows, illustrationRows, momentRows] = await Promise.all([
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
					volumeId: chapters.volumeId,
					likesCount: sql<number>`count(*)::int`
				})
				.from(chapterLikes)
				.innerJoin(chapters, eq(chapterLikes.chapterId, chapters.id))
				.where(inArray(chapters.volumeId, volumeIds))
				.groupBy(chapters.volumeId),
			db
				.select({
					volumeId: chapters.volumeId,
					bookmarksCount: sql<number>`count(*)::int`
				})
				.from(bookmarks)
				.innerJoin(chapters, eq(bookmarks.chapterId, chapters.id))
				.where(inArray(chapters.volumeId, volumeIds))
				.groupBy(chapters.volumeId),
			db
				.select({
					volumeId: illustrations.volumeId,
					count: sql<number>`count(*)::int`
				})
				.from(illustrations)
				.where(inArray(illustrations.volumeId, volumeIds))
				.groupBy(illustrations.volumeId),
			db
				.select({
					volumeId: chapters.volumeId,
					count: sql<number>`count(*)::int`
				})
				.from(chapterMoments)
				.innerJoin(chapters, eq(chapterMoments.chapterId, chapters.id))
				.where(and(inArray(chapters.volumeId, volumeIds), eq(chapters.published, true)))
				.groupBy(chapters.volumeId)
		]);
		for (const volume of visibleVolumes) {
			const created = volume.createdAt ? new Date(volume.createdAt) : null;
			volumeStats[volume.id] = {
				chapterCount: 0,
				likesCount: 0,
				bookmarksCount: 0,
				illustrationsCount: 0,
				momentsCount: 0,
				durationSeconds: 0,
				startYear: created && Number.isFinite(created.getTime()) ? created.getFullYear() : null
			};
		}
		for (const row of chapterRows) {
			volumeStats[row.volumeId].chapterCount = Number(row.chapterCount ?? 0);
			volumeStats[row.volumeId].durationSeconds = Number(row.durationSeconds ?? 0);
		}
		for (const row of likeRows) volumeStats[row.volumeId].likesCount = Number(row.likesCount ?? 0);
		for (const row of bookmarkRows)
			volumeStats[row.volumeId].bookmarksCount = Number(row.bookmarksCount ?? 0);
		for (const row of illustrationRows)
			volumeStats[row.volumeId].illustrationsCount = Number(row.count ?? 0);
		for (const row of momentRows) volumeStats[row.volumeId].momentsCount = Number(row.count ?? 0);
	}
	return { bookId: params.bookId, book, volumes: visibleVolumes, volumeStats };
};

export type BookPageData = Awaited<ReturnType<typeof load>>;
