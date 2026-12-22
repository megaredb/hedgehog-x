import { error, json } from '@sveltejs/kit';
import { listNotifications, type NotificationFilter } from '$lib/server/notifications';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	const page = Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1;
	const limit = Number.parseInt(url.searchParams.get('limit') ?? '20', 10) || 20;
	const filterParam = url.searchParams.get('filter');
	const filter: NotificationFilter =
		filterParam === 'unread' || filterParam === 'read' ? filterParam : 'all';
	const data = await listNotifications(locals.user.id, {
		page,
		pageSize: Math.min(50, Math.max(1, limit)),
		filter
	});
	return json(data, { headers: { 'cache-control': 'private, no-store' } });
};
