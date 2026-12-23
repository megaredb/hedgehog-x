import { error, json } from '@sveltejs/kit';
import { getUnreadNotificationCount, markNotificationsRead } from '$lib/server/notifications';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	let payload: { ids?: unknown };
	try {
		payload = (await request.json()) as { ids?: unknown };
	} catch {
		throw error(400, 'Ожидается JSON');
	}
	let ids: string[] | undefined;
	if (payload.ids !== undefined) {
		if (!Array.isArray(payload.ids) || payload.ids.length > 100) {
			throw error(400, 'Список уведомлений должен содержать не больше 100 id');
		}
		if (payload.ids.some((id) => typeof id !== 'string' || id.length > 36)) {
			throw error(400, 'Некорректный id уведомления');
		}
		ids = payload.ids as string[];
	}
	await markNotificationsRead(locals.user.id, { ids });
	return json({
		ok: true,
		unreadCount: await getUnreadNotificationCount(locals.user.id)
	});
};
