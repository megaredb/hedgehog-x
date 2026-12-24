import { error, json } from '@sveltejs/kit';
import { requireAdmin } from '$lib/server/admin';
import { createRateLimiter } from '$lib/server/rate-limit';
import { getDriveImportJobSnapshot } from '$lib/server/drive/import';
import type { RequestHandler } from './$types';

const statusLimiter = createRateLimiter(300, 60_000, { maxEntries: 1_000 });

export const GET: RequestHandler = async ({ locals, params }) => {
	const admin = requireAdmin(locals);
	if (!statusLimiter.allow(admin.id)) {
		throw error(429, 'Слишком много запросов статуса импорта. Попробуйте позже.');
	}
	if (!params.jobId || params.jobId.length > 64) throw error(404, 'Задание импорта не найдено');
	const snapshot = await getDriveImportJobSnapshot(params.jobId, admin.id);
	if (!snapshot) throw error(404, 'Задание импорта не найдено');
	return json(snapshot, { headers: { 'cache-control': 'private, no-store' } });
};
