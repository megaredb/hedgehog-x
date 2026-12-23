import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { getUnreadNotificationCount, markNotificationsRead } from '$lib/server/notifications';
import { parseNotificationReadRequest } from '$lib/entities/notification/read-request';
import { requireJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const readBodySchema = z.unknown();

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	const payload = await requireJsonBody(request, readBodySchema);
	const parsed = parseNotificationReadRequest(payload);
	if (!parsed.ok) throw error(400, parsed.error);
	await markNotificationsRead(locals.user.id, parsed.request);
	return json({
		ok: true,
		unreadCount: await getUnreadNotificationCount(locals.user.id)
	});
};
