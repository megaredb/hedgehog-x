import { json } from '@sveltejs/kit';
import { isAdminRole } from '$lib/server/admin';
import { matchesBearerToken } from '$lib/server/bearer-token';
import { runBackgroundWorkerTick } from '$lib/server/background-worker';
import type { RequestHandler } from './$types';

const NO_STORE_HEADERS = { 'Cache-Control': 'private, no-store' };

/**
 * Durable maintenance tick: Telegram deliveries/deletions, Drive import jobs
 * and interrupted Telegram sticker imports. Call it from an external cron with
 * `Authorization: Bearer $CRON_SECRET` (or manually as an admin session).
 */
export const POST: RequestHandler = async ({ locals, request }) => {
	const secret = process.env.CRON_SECRET?.trim();
	const authorized =
		isAdminRole(locals.user?.role) ||
		(Boolean(secret) && matchesBearerToken(request.headers.get('authorization'), secret ?? ''));
	if (!authorized) return json({ error: 'Не найдено' }, { status: 404, headers: NO_STORE_HEADERS });
	const result = await runBackgroundWorkerTick();
	return json({ ok: true, ...result }, { headers: NO_STORE_HEADERS });
};
