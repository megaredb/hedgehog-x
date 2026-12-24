import { error, json } from '@sveltejs/kit';
import { createLogger } from '$lib/shared/lib/logger';
import { requireFullAdmin } from '$lib/server/admin';
import { isTrustedRequest } from '$lib/server/request-origin';
import { getS3Client, isR2DeleteAllowed } from '$lib/server/storage/r2';
import {
	deleteOrphanUserUploads,
	scanOrphanUserUploads,
	type OrphanScanScope
} from '$lib/server/storage/r2-orphans';
import type { RequestHandler } from './$types';

const log = createLogger('AdminR2Orphans');

function parseScope(raw: string | null): OrphanScanScope {
	return raw === 'all' ? 'all' : 'user_uploads';
}

export const GET: RequestHandler = async ({ locals, url }) => {
	requireFullAdmin(locals);
	const scope = parseScope(url.searchParams.get('scope'));
	try {
		const scan = await scanOrphanUserUploads(undefined, scope);
		return json(
			{
				scope: scan.scope,
				totalCount: scan.totalCount,
				avatarCount: scan.avatarCount,
				broadcastCount: scan.broadcastCount,
				otherCount: scan.otherCount,
				totalBytes: scan.totalBytes,
				truncated: scan.truncated,
				source: scan.source,
				deleteAllowed: scan.source === 'r2' ? isR2DeleteAllowed() : true,
				minAgeHours: scan.minAgeHours,
				sampleKeys: scan.sampleKeys
			},
			{ headers: { 'Cache-Control': 'private, no-store' } }
		);
	} catch (err) {
		if (err && typeof err === 'object' && 'status' in err) throw err;
		log.error('Failed to scan R2 orphans:', err);
		throw error(500, 'Не удалось проверить файлы в R2');
	}
};

export const POST: RequestHandler = async ({ locals, request, url }) => {
	requireFullAdmin(locals);
	if (!isTrustedRequest(request, url)) {
		throw error(403, 'Некорректный источник запроса');
	}
	if (getS3Client() && !isR2DeleteAllowed()) {
		throw error(403, 'Удаление из R2 отключено в этой среде (R2_ALLOW_DELETE=false)');
	}
	const scope = parseScope(url.searchParams.get('scope'));
	try {
		const result = await deleteOrphanUserUploads(undefined, 500, scope);
		return json(result, { headers: { 'Cache-Control': 'private, no-store' } });
	} catch (err) {
		if (err && typeof err === 'object' && 'status' in err) throw err;
		log.error('Failed to delete R2 orphans:', err);
		throw error(500, 'Не удалось удалить неиспользуемые файлы в R2');
	}
};
