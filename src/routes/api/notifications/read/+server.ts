import { error, json } from '@sveltejs/kit';
import { getUnreadNotificationCount, markNotificationsRead } from '$lib/server/notifications';
import { parseNotificationReadRequest } from '$lib/notifications/read-request';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	let payload: unknown;
	try {
		payload = await request.json();
	} catch {
		throw error(400, 'Ожидается JSON');
	}
	const parsed = parseNotificationReadRequest(payload);
	if (!parsed.ok) throw error(400, parsed.error);
	await markNotificationsRead(locals.user.id, parsed.request);
	return json({
		ok: true,
		unreadCount: await getUnreadNotificationCount(locals.user.id)
	});
};
