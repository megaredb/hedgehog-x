import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import {
	getNotificationPreferences,
	setNotificationPreferences,
	type NotificationPreferencesPatch
} from '$lib/server/notifications';
import { hasLinkedTelegramAccount } from '$lib/server/telegram-notifications';
import { requireJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const settingsBodySchema = z.record(z.string(), z.unknown(), { error: 'Ожидается JSON' });

const PREFERENCE_KEYS = [
	'chapterNotifications',
	'paymentNotifications',
	'subscriptionExpiryNotifications',
	'systemNotifications',
	'leaderboardNotifications',
	'proposalNotifications',
	'broadcastOfficialNotifications',
	'broadcastCommunityNotifications',
	'telegramNotifications',
	'telegramQuiet'
] as const;

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	const preferences = await getNotificationPreferences(locals.user.id);
	return json(
		{ enabled: preferences.chapterNotifications, ...preferences },
		{ headers: { 'cache-control': 'private, no-store' } }
	);
};

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	const payload = await requireJsonBody(request, settingsBodySchema);
	const patch: NotificationPreferencesPatch = {};
	if (typeof payload.enabled === 'boolean') patch.chapterNotifications = payload.enabled;
	for (const key of PREFERENCE_KEYS) {
		if (typeof payload[key] === 'boolean') patch[key] = payload[key];
	}
	if (Object.keys(patch).length === 0) {
		throw error(400, 'Нужно передать хотя бы одну настройку уведомлений');
	}
	if (patch.telegramNotifications === true || patch.telegramQuiet === true) {
		if (!(await hasLinkedTelegramAccount(locals.user.id))) {
			throw error(400, 'Сначала привяжите Telegram к аккаунту');
		}
	}
	const preferences = await setNotificationPreferences(locals.user.id, patch);
	return json({ ok: true, enabled: preferences.chapterNotifications, ...preferences });
};
