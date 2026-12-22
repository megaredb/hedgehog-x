import { error, json } from '@sveltejs/kit';
import { parsePushSubscriptionInput, savePushSubscription } from '$lib/server/push';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	let payload: { subscription?: unknown };
	try {
		payload = (await request.json()) as { subscription?: unknown };
	} catch {
		throw error(400, 'Ожидается JSON');
	}
	const subscription = parsePushSubscriptionInput(payload.subscription);
	if (!subscription) throw error(400, 'Некорректная push-подписка');
	await savePushSubscription(locals.user.id, subscription, request.headers.get('user-agent'));
	return json({ ok: true }, { headers: { 'cache-control': 'private, no-store' } });
};
