import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { chapters, volumes } from '$lib/server/db/schema';
import { isAdminRole } from '$lib/server/admin';
import { normalizeVersionId } from '$lib/entities/audio/audio-version';
import { getMostReplayed } from '$lib/server/listening-heatmap';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params, url }) => {
	const chapterId = params.id ?? '';
	if (!chapterId) return json({ buckets: null, sessionCount: 0 }, { status: 404 });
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
			{ buckets: null, sessionCount: 0 },
			{ status: 404, headers: { 'cache-control': 'no-store' } }
		);
	}
	const versionId = normalizeVersionId(url.searchParams.get('versionId') ?? 'default');
	const result = await getMostReplayed(chapterId, versionId);
	return json(result, {
		headers: { 'cache-control': 'private, max-age=60, stale-while-revalidate=120' }
	});
};
