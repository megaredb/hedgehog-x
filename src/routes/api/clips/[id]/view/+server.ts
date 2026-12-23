import { json, type RequestHandler } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { chapters, sharedClips, volumes } from '$lib/server/db/schema';
import { isAdminRole } from '$lib/server/admin';
import { buildClipViewerKey, recordClipView } from '$lib/server/clip-views';

const NO_STORE_HEADERS = { 'Cache-Control': 'private, no-store' } as const;

/**
 * Records a view of a public clip after the page is shown (client beacon).
 * Idempotent per viewer per day; a GET load / hover preload never calls this.
 */
export const POST: RequestHandler = async ({ params, locals, request, getClientAddress }) => {
	const id = params.id?.trim();
	if (!id || id.length > 16) {
		return json({ error: 'Фрагмент не найден' }, { status: 404, headers: NO_STORE_HEADERS });
	}

	const [row] = await db
		.select({
			id: sharedClips.id,
			userId: sharedClips.userId,
			isPublic: sharedClips.isPublic,
			viewsCount: sharedClips.viewsCount,
			chapterPublished: chapters.published,
			volumePublished: volumes.published
		})
		.from(sharedClips)
		.innerJoin(chapters, eq(sharedClips.chapterId, chapters.id))
		.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
		.where(eq(sharedClips.id, id))
		.limit(1);

	if (!row || !row.isPublic) {
		return json({ error: 'Фрагмент не найден' }, { status: 404, headers: NO_STORE_HEADERS });
	}
	const isAdmin = isAdminRole(locals.user?.role);
	if (!isAdmin && (!row.chapterPublished || !row.volumePublished)) {
		return json({ error: 'Фрагмент не найден' }, { status: 404, headers: NO_STORE_HEADERS });
	}

	// The author opening their own link is not a view.
	if (locals.user && locals.user.id === row.userId) {
		return json(
			{ ok: true, counted: false, viewsCount: row.viewsCount },
			{ headers: NO_STORE_HEADERS }
		);
	}

	let clientAddress = 'unknown';
	try {
		clientAddress = getClientAddress();
	} catch {
		// Ignore when unavailable in test contexts.
	}
	const viewerKey = buildClipViewerKey(
		locals.user?.id,
		clientAddress,
		request.headers.get('user-agent') ?? ''
	);
	const result = await recordClipView({ clipId: row.id, viewerKey });
	return json({ ok: true, ...result }, { headers: NO_STORE_HEADERS });
};
