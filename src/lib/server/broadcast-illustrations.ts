import { asc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcasts, chapterIllustrations, illustrations } from '$lib/server/db/schema';

export async function getChapterIllustrations(chapterId: string) {
	return db
		.select({
			id: chapterIllustrations.id,
			imageUrl: illustrations.imageUrl,
			caption: illustrations.caption,
			showAtSeconds: chapterIllustrations.showAtSeconds,
			sortOrder: chapterIllustrations.sortOrder
		})
		.from(chapterIllustrations)
		.innerJoin(illustrations, eq(illustrations.id, chapterIllustrations.illustrationId))
		.where(eq(chapterIllustrations.chapterId, chapterId))
		.orderBy(asc(chapterIllustrations.showAtSeconds), asc(chapterIllustrations.sortOrder));
}

export async function getBroadcastIllustrations(broadcastId: string) {
	const [broadcast] = await db
		.select({ chapterId: broadcasts.chapterId })
		.from(broadcasts)
		.where(eq(broadcasts.id, broadcastId))
		.limit(1);
	if (!broadcast) return [];
	return getChapterIllustrations(broadcast.chapterId);
}
