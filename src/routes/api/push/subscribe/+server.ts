import { error, json } from '@sveltejs/kit';
import {
	countPushSubscriptionsForUser,
	parsePushSubscriptionInput,
	savePushSubscription
} from '$lib/server/push';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	let payload: { subscription?: unknown; deviceKey?: unknown };
	try {
		payload = (await request.json()) as { subscription?: unknown; deviceKey?: unknown };
	} catch {
		throw error(400, 'Ожидается JSON');
	}
	const subscription = parsePushSubscriptionInput(payload.subscription);
	if (!subscription) throw error(400, 'Некорректная push-подписка');
	let deviceKey: string | null = null;
	if (payload.deviceKey !== undefined && payload.deviceKey !== null) {
		if (typeof payload.deviceKey !== 'string') throw error(400, 'Некорректный ключ устройства');
		deviceKey = payload.deviceKey.trim();
		if (!/^[A-Za-z0-9_-]{16,128}$/.test(deviceKey)) {
			throw error(400, 'Некорректный ключ устройства');
		}
	}
	await savePushSubscription(
		locals.user.id,
		subscription,
		request.headers.get('user-agent'),
		deviceKey
	);
	return json(
		{ ok: true, deviceCount: await countPushSubscriptionsForUser(locals.user.id) },
		{ headers: { 'cache-control': 'private, no-store' } }
	);
};
