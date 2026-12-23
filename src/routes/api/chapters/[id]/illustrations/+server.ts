import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { chapters, volumes } from '$lib/server/db/schema';
import { isAdminRole } from '$lib/server/admin';
import { getChapterIllustrations } from '$lib/server/broadcasts';
import { getChapterMoments } from '$lib/server/moments';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params, url }) => {
	const chapterId = params.id ?? '';
	if (!chapterId) {
		return json(
			{ illustrations: [], moments: [] },
			{ status: 404, headers: { 'cache-control': 'no-store' } }
		);
	}
	const [chapter] = await db
		.select({ published: chapters.published, volumePublished: volumes.published })
		.from(chapters)
		.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
		.where(eq(chapters.id, chapterId))
		.limit(1);
	if (
		!chapter ||
		(!isAdminRole(locals.user?.role) && (!chapter.published || !chapter.volumePublished))
	) {
		return json(
			{ illustrations: [], moments: [] },
			{ status: 404, headers: { 'cache-control': 'no-store' } }
		);
	}
	const versionId = url.searchParams.get('versionId') ?? 'default';
	const [illustrations, moments] = await Promise.all([
		getChapterIllustrations(chapterId, versionId),
		getChapterMoments(chapterId, versionId, { fallbackToDefault: true })
	]);
	return json({ illustrations, moments }, { headers: { 'cache-control': 'no-store' } });
};
