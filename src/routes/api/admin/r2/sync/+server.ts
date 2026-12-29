import { error, json } from '@sveltejs/kit';
import { createLogger } from '$lib/shared/lib/logger';
import { requireFullAdmin } from '$lib/server/admin';
import { isTrustedRequest } from '$lib/server/request-origin';
import { syncR2ToMediaAssets } from '$lib/server/storage/media-catalog';
import type { RequestHandler } from './$types';

const log = createLogger('AdminR2Sync');

export const POST: RequestHandler = async ({ locals, request, url }) => {
	requireFullAdmin(locals);
	if (!isTrustedRequest(request, url)) {
		throw error(403, 'Некорректный источник запроса');
	}
	try {
		const result = await syncR2ToMediaAssets();
		return json(result, { headers: { 'Cache-Control': 'private, no-store' } });
	} catch (err) {
		if (err && typeof err === 'object' && 'status' in err) throw err;
		log.error('Failed to sync R2 to media catalog:', err);
		throw error(500, 'Не удалось синхронизировать каталог с R2');
	}
};
