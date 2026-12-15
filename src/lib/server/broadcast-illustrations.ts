import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcasts } from '$lib/server/db/schema';
import { getChapterIllustrationMoments } from '$lib/server/moments';

export async function getChapterIllustrations(chapterId: string, versionId = 'default') {
	return getChapterIllustrationMoments(chapterId, versionId);
}

export async function getBroadcastIllustrations(broadcastId: string) {
	const [broadcast] = await db
		.select({ chapterId: broadcasts.chapterId, versionId: broadcasts.versionId })
		.from(broadcasts)
		.where(eq(broadcasts.id, broadcastId))
		.limit(1);
	if (!broadcast) return [];
	return getChapterIllustrationMoments(broadcast.chapterId, broadcast.versionId ?? 'default');
}
