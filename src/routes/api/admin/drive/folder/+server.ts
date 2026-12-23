import { error, json } from '@sveltejs/kit';
import { createLogger } from '$lib/shared/lib/logger';
import { requireAdmin } from '$lib/server/admin';
import { createRateLimiter } from '$lib/server/rate-limit';
import { parseDriveFolderReference } from '$lib/entities/drive/urls';
import { fetchDriveFolderListing } from '$lib/server/drive/listing';
import type { RequestHandler } from './$types';

const log = createLogger('AdminDriveFolder');
const folderLimiter = createRateLimiter(60, 10 * 60_000, { maxEntries: 1_000 });

export const GET: RequestHandler = async ({ locals, url }) => {
	const admin = requireAdmin(locals);
	if (!folderLimiter.allow(admin.id)) {
		throw error(429, 'Слишком много запросов к Google Drive. Попробуйте позже.');
	}
	const input = url.searchParams.get('url') ?? url.searchParams.get('id') ?? '';
	const folderId = parseDriveFolderReference(input);
	if (!folderId) throw error(400, 'Некорректная ссылка на папку Google Drive');
	try {
		const listing = await fetchDriveFolderListing(folderId);
		return json(listing, { headers: { 'cache-control': 'private, no-store' } });
	} catch (e) {
		log.warn('Failed to fetch Drive folder listing:', e);
		throw error(
			502,
			e instanceof Error ? e.message : 'Не удалось получить список файлов Google Drive'
		);
	}
};
