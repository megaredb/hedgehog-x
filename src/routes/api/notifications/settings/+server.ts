import { error, json } from '@sveltejs/kit';
import {
	getNotificationPreferences,
	setNotificationPreferences,
	type NotificationPreferencesPatch
} from '$lib/server/notifications';
import { hasLinkedTelegramAccount } from '$lib/server/telegram-notifications';
import type { RequestHandler } from './$types';

const PREFERENCE_KEYS = [
	'chapterNotifications',
	'paymentNotifications',
	'systemNotifications',
	'proposalNotifications',
	'broadcastOfficialNotifications',
	'broadcastCommunityNotifications',
	'pushNotifications',
	'pushQuiet',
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
	let payload: Record<string, unknown>;
	try {
		const parsed = (await request.json()) as unknown;
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
			throw new Error('invalid');
		}
		payload = parsed as Record<string, unknown>;
	} catch {
		throw error(400, 'Ожидается JSON');
	}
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
