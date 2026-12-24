import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { requireAdmin, requireFullAdmin } from '$lib/server/admin';
import { isTrustedRequest } from '$lib/server/request-origin';
import {
	deleteMediaAssetById,
	normalizeTags,
	updateMediaAsset
} from '$lib/server/storage/media-catalog';
import { jsonError } from '$lib/server/http-json';
import { requireJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const mediaAssetSchema = z.looseObject(
	{
		originalName: z.unknown().optional(),
		alt: z.unknown().optional(),
		tags: z.unknown().optional(),
		bookId: z.unknown().optional(),
		volumeId: z.unknown().optional()
	},
	{ error: 'Некорректные данные' }
);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const PATCH: RequestHandler = async ({ locals, params, request, url }) => {
	requireAdmin(locals);
	if (!isTrustedRequest(request, url)) {
		throw error(403, 'Некорректный источник запроса');
	}
	const id = params.id?.trim();
	if (!id || !UUID_RE.test(id)) throw error(400, 'Некорректный ID медиафайла');

	const input = await requireJsonBody(request, mediaAssetSchema, 'Некорректные данные');
	const updated = await updateMediaAsset(id, {
		...(typeof input.originalName === 'string' ? { originalName: input.originalName } : {}),
		...(input.alt === null || typeof input.alt === 'string'
			? { alt: input.alt as string | null }
			: {}),
		...(input.tags !== undefined ? { tags: normalizeTags(input.tags) } : {}),
		...(input.bookId === null || typeof input.bookId === 'string'
			? { bookId: input.bookId as string | null }
			: {}),
		...(input.volumeId === null || typeof input.volumeId === 'string'
			? { volumeId: input.volumeId as string | null }
			: {})
	});

	if (!updated) throw error(404, 'Файл не найден');
	return json({ file: updated });
};

export const DELETE: RequestHandler = async ({ locals, params, request, url }) => {
	requireFullAdmin(locals);
	if (!isTrustedRequest(request, url)) {
		throw error(403, 'Некорректный источник запроса');
	}
	const id = params.id?.trim();
	if (!id || !UUID_RE.test(id)) throw error(400, 'Некорректный ID медиафайла');

	const result = await deleteMediaAssetById(id);
	if (result.status === 'not_found') {
		throw error(404, 'Файл не найден в каталоге');
	}
	if (result.status === 'in_use') {
		return jsonError(409, 'in_use', 'Файл используется и не может быть удалён', {
			extra: { usages: result.usages }
		});
	}
	if (result.status === 'delete_disabled') {
		throw error(403, 'Удаление из R2 отключено в этой среде (R2_ALLOW_DELETE=false)');
	}
	if (result.status === 'failed') {
		throw error(500, 'Не удалось удалить файл из хранилища');
	}

	return json({ deleted: true, key: result.key });
};
