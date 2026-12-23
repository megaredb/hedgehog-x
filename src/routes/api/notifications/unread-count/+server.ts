import { error, json } from '@sveltejs/kit';
import { getUnreadNotificationCount } from '$lib/server/notifications';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	const unreadCount = await getUnreadNotificationCount(locals.user.id);
	return json({ unreadCount }, { headers: { 'cache-control': 'private, no-store' } });
};
