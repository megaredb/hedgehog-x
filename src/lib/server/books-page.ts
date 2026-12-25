import { db } from '$lib/server/db';
import {
	books,
	volumes,
	chapters,
	chapterLikes,
	bookmarks,
	illustrations,
	chapterMoments
} from '$lib/server/db';
import { and, eq, sql } from 'drizzle-orm';

export const load = async () => {
	const catalog = await db
		.select({
			id: books.id,
			title: books.title,
			description: books.description,
			coverUrl: books.coverUrl,
			blurhash: books.blurhash,
			themeColor: books.themeColor,
			volumeCount: sql<number>`count(distinct ${volumes.id})`,
			chapterCount: sql<number>`count(${chapters.id})`,
			durationSeconds: sql<number>`coalesce(sum(${chapters.durationSeconds}), 0)::float8`
		})
		.from(books)
		.leftJoin(volumes, and(eq(volumes.bookId, books.id), eq(volumes.published, true)))
		.leftJoin(chapters, and(eq(chapters.volumeId, volumes.id), eq(chapters.published, true)))
		.groupBy(books.id)
		.orderBy(books.sortOrder, books.title);

	const [likeRows, bookmarkRows, illustrationRows, momentRows] = await Promise.all([
		db
			.select({ bookId: volumes.bookId, count: sql<number>`count(*)::int` })
			.from(chapterLikes)
			.innerJoin(chapters, eq(chapterLikes.chapterId, chapters.id))
			.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
			.where(and(eq(chapters.published, true), eq(volumes.published, true)))
			.groupBy(volumes.bookId),
		db
			.select({ bookId: volumes.bookId, count: sql<number>`count(*)::int` })
			.from(bookmarks)
			.innerJoin(chapters, eq(bookmarks.chapterId, chapters.id))
			.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
			.where(and(eq(chapters.published, true), eq(volumes.published, true)))
			.groupBy(volumes.bookId),
		db
			.select({ bookId: volumes.bookId, count: sql<number>`count(*)::int` })
			.from(illustrations)
			.innerJoin(volumes, eq(illustrations.volumeId, volumes.id))
			.where(eq(volumes.published, true))
			.groupBy(volumes.bookId),
		db
			.select({ bookId: volumes.bookId, count: sql<number>`count(*)::int` })
			.from(chapterMoments)
			.innerJoin(chapters, eq(chapterMoments.chapterId, chapters.id))
			.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
			.where(and(eq(chapters.published, true), eq(volumes.published, true)))
			.groupBy(volumes.bookId)
	]);

	const byBook = (rows: { bookId: string; count: number }[]) =>
		new Map(rows.map((row) => [row.bookId, Number(row.count ?? 0)] as const));
	const likesByBook = byBook(likeRows);
	const bookmarksByBook = byBook(bookmarkRows);
	const illustrationsByBook = byBook(illustrationRows);
	const momentsByBook = byBook(momentRows);

	return {
		books: catalog.map((book) => ({
			...book,
			volumeCount: Number(book.volumeCount),
			chapterCount: Number(book.chapterCount),
			durationSeconds: Number(book.durationSeconds ?? 0),
			likesCount: likesByBook.get(book.id) ?? 0,
			bookmarksCount: bookmarksByBook.get(book.id) ?? 0,
			illustrationsCount: illustrationsByBook.get(book.id) ?? 0,
			momentsCount: momentsByBook.get(book.id) ?? 0
		}))
	};
};

export type BooksPageData = Awaited<ReturnType<typeof load>>;
