import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { removePushSubscription } from '$lib/server/push';
import { requireJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const unsubscribeBodySchema = z.looseObject({ endpoint: z.unknown().optional() });

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	const payload = await requireJsonBody(request, unsubscribeBodySchema);
	const endpoint = typeof payload.endpoint === 'string' ? payload.endpoint.trim() : '';
	if (!endpoint || endpoint.length > 4096) throw error(400, 'Некорректная push-подписка');
	await removePushSubscription(locals.user.id, endpoint);
	return json({ ok: true }, { headers: { 'cache-control': 'private, no-store' } });
};
