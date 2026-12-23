import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import {
	countPushSubscriptionsForUser,
	parsePushSubscriptionInput,
	savePushSubscription,
	PushDeviceLimitError,
	PushSubscriptionOwnershipError
} from '$lib/server/push';
import { createRateLimiter } from '$lib/server/rate-limit';
import { cacheHeaders } from '$lib/server/http-cache';
import { requireJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const subscribeBodySchema = z.looseObject({
	subscription: z.unknown().optional(),
	deviceKey: z.unknown().optional(),
	quiet: z.unknown().optional()
});

const pushSubscribeLimiter = createRateLimiter(30, 60_000, { maxEntries: 2_000 });

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	if (!pushSubscribeLimiter.allow(locals.user.id)) {
		return json(
			{ error: 'Слишком много запросов на подписку. Попробуйте позже.' },
			{
				status: 429,
				headers: cacheHeaders('privateNoStore', { 'Retry-After': '60' })
			}
		);
	}
	const payload = await requireJsonBody(request, subscribeBodySchema);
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
	let quiet: boolean | undefined;
	if (payload.quiet !== undefined) {
		if (typeof payload.quiet !== 'boolean') throw error(400, 'Некорректная настройка тихого push');
		quiet = payload.quiet;
	}
	let savedQuiet: boolean;
	try {
		savedQuiet = await savePushSubscription(
			locals.user.id,
			subscription,
			request.headers.get('user-agent'),
			deviceKey,
			quiet
		);
	} catch (e) {
		if (e instanceof PushSubscriptionOwnershipError) {
			return json(
				{ error: 'Эта push-подписка уже привязана к другому аккаунту' },
				{ status: 409, headers: cacheHeaders('privateNoStore') }
			);
		}
		if (e instanceof PushDeviceLimitError) {
			return json(
				{ error: `Достигнут лимит устройств для push-уведомлений (${e.limit})` },
				{ status: 409, headers: cacheHeaders('privateNoStore') }
			);
		}
		throw e;
	}
	return json(
		{
			ok: true,
			deviceCount: await countPushSubscriptionsForUser(locals.user.id),
			quiet: savedQuiet
		},
		{ headers: cacheHeaders('privateNoStore') }
	);
};
