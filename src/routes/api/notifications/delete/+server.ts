import { error, json } from '@sveltejs/kit';
import { deleteNotifications, getUnreadNotificationCount } from '$lib/server/notifications';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	let payload: { ids?: unknown };
	try {
		payload = (await request.json()) as { ids?: unknown };
	} catch {
		throw error(400, 'Ожидается JSON');
	}
	if (
		!Array.isArray(payload.ids) ||
		payload.ids.length === 0 ||
		payload.ids.length > 500 ||
		payload.ids.some((id) => typeof id !== 'string' || id.length > 36)
	) {
		throw error(400, 'Некорректный список уведомлений');
	}
	await deleteNotifications(locals.user.id, payload.ids as string[]);
	return json({
		ok: true,
		unreadCount: await getUnreadNotificationCount(locals.user.id)
	});
};
