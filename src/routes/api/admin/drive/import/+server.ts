import { error, json } from '@sveltejs/kit';
import { createLogger } from '$lib/shared/lib/logger';
import { requireAdmin } from '$lib/server/admin';
import { createRateLimiter } from '$lib/server/rate-limit';
import { startDriveImportJob } from '$lib/server/drive/import';
import type { RequestHandler } from './$types';

const log = createLogger('AdminDriveImport');
const importLimiter = createRateLimiter(10, 10 * 60_000, { maxEntries: 1_000 });
const MAX_IMPORT_BODY_BYTES = 64 * 1024;

export const POST: RequestHandler = async ({ locals, request }) => {
	const admin = requireAdmin(locals);
	if (!importLimiter.allow(admin.id)) {
		throw error(429, 'Слишком много запусков импорта. Попробуйте позже.');
	}
	const contentLength = Number(request.headers.get('content-length') ?? '0');
	if (Number.isFinite(contentLength) && contentLength > MAX_IMPORT_BODY_BYTES) {
		throw error(413, 'Слишком большой запрос импорта');
	}
	let raw: string;
	try {
		raw = await request.text();
	} catch {
		throw error(400, 'Не удалось прочитать тело запроса');
	}
	if (raw.length > MAX_IMPORT_BODY_BYTES) throw error(413, 'Слишком большой запрос импорта');
	let body: unknown;
	try {
		body = JSON.parse(raw);
	} catch {
		throw error(400, 'Некорректный JSON');
	}
	let result;
	try {
		result = await startDriveImportJob(admin.id, body);
	} catch (e) {
		log.error('Failed to start Drive import job:', e);
		throw error(500, 'Не удалось запустить импорт из Google Drive');
	}
	if (!result.ok) throw error(result.status, result.error);
	return json(
		{ jobId: result.jobId },
		{ status: 202, headers: { 'cache-control': 'private, no-store' } }
	);
};
