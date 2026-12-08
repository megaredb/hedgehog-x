import { error, json } from '@sveltejs/kit';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { bookmarks } from '$lib/server/db/schema';
import { hasBroadcastAccess, syncBroadcast } from '$lib/server/broadcasts';
import { assertBroadcastVisible } from '$lib/server/broadcast-visibility';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, locals }) => {
	const currentUser = locals.user;
	if (!currentUser) throw error(401, 'Требуется вход');
	if (!(await hasBroadcastAccess(currentUser))) throw error(403, 'Нужна подписка');
	const state = await syncBroadcast(params.id ?? '');
	if (!state) throw error(404, 'Трансляция не найдена');
	assertBroadcastVisible(currentUser, state);
	if (!state.hostUserId) return json({ bookmarks: [] });
	const rows = await db
		.select({
			id: bookmarks.id,
			versionId: bookmarks.versionId,
			timestampSeconds: bookmarks.timestampSeconds,
			endTimestampSeconds: bookmarks.endTimestampSeconds,
			note: bookmarks.note
		})
		.from(bookmarks)
		.where(and(eq(bookmarks.userId, state.hostUserId), eq(bookmarks.chapterId, state.chapterId)))
		.orderBy(asc(bookmarks.timestampSeconds));
	return json({ bookmarks: rows }, { headers: { 'Cache-Control': 'private, no-store' } });
};
