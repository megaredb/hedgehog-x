import { type ServerLoadEvent } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import {
	books,
	volumes,
	chapters,
	chapterAudioVersions,
	illustrations,
	chapterLikes,
	volumeLikes
} from '$lib/server/db';
import { user as userTable } from '$lib/server/db';
import { count, desc } from 'drizzle-orm';
import { countActiveSubscribers } from '$lib/server/subscriptions/reports';
import { getPresenceSummary } from '$lib/server/presence';

export const load = async ({ parent }: ServerLoadEvent) => {
	await parent();

	const [
		[booksC],
		[volumesC],
		[chaptersC],
		[chapterVersionsC],
		[illustrationsC],
		[usersC],
		subscribers,
		[chapterLikesC],
		[volumeLikesC]
	] = await Promise.all([
		db.select({ count: count() }).from(books),
		db.select({ count: count() }).from(volumes),
		db.select({ count: count() }).from(chapters),
		db.select({ count: count() }).from(chapterAudioVersions),
		db.select({ count: count() }).from(illustrations),
		db.select({ count: count() }).from(userTable),
		countActiveSubscribers(),
		db.select({ count: count() }).from(chapterLikes),
		db.select({ count: count() }).from(volumeLikes)
	]);

	const recentBooks = await db.select().from(books).orderBy(desc(books.updatedAt)).limit(5);

	return {
		counts: {
			books: booksC?.count ?? 0,
			volumes: volumesC?.count ?? 0,
			// «Аудиоглавы» = каждая озвучка: текущая глава + её архивные версии.
			chapters: Number(chaptersC?.count ?? 0) + Number(chapterVersionsC?.count ?? 0),
			illustrations: illustrationsC?.count ?? 0,
			likes: Number(chapterLikesC?.count ?? 0) + Number(volumeLikesC?.count ?? 0),
			users: usersC?.count ?? 0,
			subscribers
		},
		online: await getPresenceSummary(),
		recentBooks
	};
};

export type AdminHomePageData = Awaited<ReturnType<typeof load>>;
