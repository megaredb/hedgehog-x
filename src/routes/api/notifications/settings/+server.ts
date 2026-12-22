import { error, json } from '@sveltejs/kit';
import {
	getChapterNotificationsEnabled,
	setChapterNotificationsEnabled
} from '$lib/server/notifications';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	return json(
		{ enabled: await getChapterNotificationsEnabled(locals.user.id) },
		{ headers: { 'cache-control': 'private, no-store' } }
	);
};

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	let payload: { enabled?: unknown };
	try {
		payload = (await request.json()) as { enabled?: unknown };
	} catch {
		throw error(400, 'Ожидается JSON');
	}
	if (typeof payload.enabled !== 'boolean') throw error(400, 'Нужно логическое значение');
	await setChapterNotificationsEnabled(locals.user.id, payload.enabled);
	return json({ ok: true, enabled: payload.enabled });
};
