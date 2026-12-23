import { error, json } from '@sveltejs/kit';
import { createLogger } from '$lib/shared/lib/logger';
import { requireAdmin } from '$lib/server/admin';
import { cacheHeaders } from '$lib/server/http-cache';
import { DEFAULT_UPLOAD_SETTINGS, loadUploadSettings } from '$lib/server/site-settings';
import { StorageValidationError, type MediaType } from '$lib/server/storage/r2';
import {
	normalizeTags,
	queryMediaAssets,
	uploadAndCatalogFile
} from '$lib/server/storage/media-catalog';
import type { RequestHandler } from './$types';

const log = createLogger('AdminR2Files');
const MEDIA_TYPES = new Set<MediaType>(['image', 'audio', 'video', 'document']);

function limitsFor(
	settings: Awaited<ReturnType<typeof loadUploadSettings>>
): Record<MediaType, number> {
	return {
		image: settings.imageMaxBytes,
		audio: settings.audioMaxBytes,
		video: settings.videoMaxBytes,
		document: settings.documentMaxBytes
	};
}

function parseType(value: string | null): MediaType {
	if (!value || !MEDIA_TYPES.has(value as MediaType)) {
		throw error(400, 'Некорректный тип файла');
	}
	return value as MediaType;
}

export const GET: RequestHandler = async ({ locals, url }) => {
	requireAdmin(locals);
	const rawType = url.searchParams.get('type');
	const type: MediaType | 'all' = !rawType || rawType === 'all' ? 'all' : parseType(rawType);
	const folder = url.searchParams.get('folder');
	const q = url.searchParams.get('q');
	const bookId = url.searchParams.get('bookId');
	const volumeId = url.searchParams.get('volumeId');
	const unusedOnly = url.searchParams.get('unusedOnly') === '1';
	const pageParam = Number(url.searchParams.get('page') ?? url.searchParams.get('cursor') ?? 1);
	const limitParam = Number(url.searchParams.get('limit') ?? 36);
	const page = Number.isFinite(pageParam) && pageParam >= 1 ? Math.trunc(pageParam) : 1;
	const limit =
		Number.isFinite(limitParam) && limitParam >= 1 ? Math.min(80, Math.trunc(limitParam)) : 36;

	const [limits, result] = await Promise.all([
		loadUploadSettings().catch(() => ({ ...DEFAULT_UPLOAD_SETTINGS })),
		queryMediaAssets({ type, folder, q, bookId, volumeId, unusedOnly, page, limit })
	]);

	const mapLimits = limitsFor(limits);
	return json(
		{
			...result,
			nextCursor: result.hasMore ? String(result.page + 1) : null,
			maxBytes: type === 'all' ? mapLimits.image : mapLimits[type]
		},
		{ headers: cacheHeaders('privateNoStore') }
	);
};

export const POST: RequestHandler = async ({ locals, request }) => {
	requireAdmin(locals);
	const form = await request.formData();
	const type = parseType(String(form.get('type') ?? ''));
	const file = form.get('file');
	if (!(file instanceof File) || file.size === 0) {
		throw error(400, 'Выберите файл для загрузки');
	}
	const limits = await loadUploadSettings().catch(() => ({ ...DEFAULT_UPLOAD_SETTINGS }));
	const maxBytes = limitsFor(limits)[type];
	if (file.size > maxBytes) {
		throw error(413, 'Файл больше ' + Math.round(maxBytes / 1024 / 1024) + ' МБ');
	}

	const folder = String(form.get('folder') ?? '').trim() || null;
	const bookId = String(form.get('bookId') ?? '').trim() || null;
	const volumeId = String(form.get('volumeId') ?? '').trim() || null;
	const alt = String(form.get('alt') ?? '').trim() || null;
	const tags = normalizeTags(form.get('tags'));

	try {
		const buffer = Buffer.from(await file.arrayBuffer());
		const uploaded = await uploadAndCatalogFile({
			buffer,
			type,
			originalName: file.name,
			contentType: file.type,
			folder,
			maxBytes,
			bookId,
			volumeId,
			alt,
			tags,
			uploadedBy: locals.user?.id ?? null
		});

		return json({ file: uploaded });
	} catch (e) {
		if (e instanceof StorageValidationError) throw error(400, e.message);
		if (e && typeof e === 'object' && 'status' in e) throw e;
		log.error('Failed to upload media file:', e);
		throw error(500, 'Не удалось загрузить файл');
	}
};
