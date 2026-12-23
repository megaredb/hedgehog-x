import { error, json } from '@sveltejs/kit';
import { removePushSubscription } from '$lib/server/push';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	let payload: { endpoint?: unknown };
	try {
		payload = (await request.json()) as { endpoint?: unknown };
	} catch {
		throw error(400, 'Ожидается JSON');
	}
	const endpoint = typeof payload.endpoint === 'string' ? payload.endpoint.trim() : '';
	if (!endpoint || endpoint.length > 4096) throw error(400, 'Некорректная push-подписка');
	await removePushSubscription(locals.user.id, endpoint);
	return json({ ok: true }, { headers: { 'cache-control': 'private, no-store' } });
};
