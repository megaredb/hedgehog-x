import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { deleteNotifications, getUnreadNotificationCount } from '$lib/server/notifications';
import { requireJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const deleteBodySchema = z.looseObject({ ids: z.unknown().optional() });

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	const payload = await requireJsonBody(request, deleteBodySchema);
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
