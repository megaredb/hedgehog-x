import { error, json } from '@sveltejs/kit';
import { hasBroadcastAccess, syncBroadcast } from '$lib/server/broadcasts';
import { assertBroadcastVisible } from '$lib/server/broadcast-visibility';
import { listHostBookmarksForBroadcastItem } from '$lib/server/broadcast-bookmarks';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, locals }) => {
	const currentUser = locals.user;
	if (!currentUser) throw error(401, 'Требуется вход');
	if (!(await hasBroadcastAccess(currentUser))) throw error(403, 'Нужна подписка');
	const state = await syncBroadcast(params.id ?? '');
	if (!state) throw error(404, 'Трансляция не найдена');
	assertBroadcastVisible(currentUser, state);
	if (!state.hostUserId) return json({ bookmarks: [] });
	const rows = await listHostBookmarksForBroadcastItem(state);
	return json({ bookmarks: rows }, { headers: { 'Cache-Control': 'private, no-store' } });
};
