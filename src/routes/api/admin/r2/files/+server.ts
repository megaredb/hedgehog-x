import { error, json } from '@sveltejs/kit';
import { createLogger } from '$lib/logger';
import { requireAdmin } from '$lib/server/admin';
import { DEFAULT_UPLOAD_SETTINGS, loadUploadSettings } from '$lib/server/site-settings';
import {
	listMediaFiles,
	uploadAudio,
	uploadDocument,
	uploadImage,
	uploadVideo,
	StorageValidationError,
	type MediaType
} from '$lib/server/storage/r2';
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
	const type = parseType(url.searchParams.get('type'));
	const cursor = url.searchParams.get('cursor');
	const limits = await loadUploadSettings().catch(() => ({ ...DEFAULT_UPLOAD_SETTINGS }));
	const result = await listMediaFiles({ type, cursor });
	return json({ ...result, maxBytes: limitsFor(limits)[type] });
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

	try {
		const buffer = Buffer.from(await file.arrayBuffer());
		const uploaded =
			type === 'image'
				? await uploadImage(buffer, { folder: 'library', maxBytes })
				: type === 'audio'
					? await uploadAudio(buffer, {
							folder: 'audio',
							originalFilename: file.name,
							maxBytes
						})
					: type === 'video'
						? await uploadVideo(buffer, {
								folder: 'video',
								originalFilename: file.name,
								maxBytes
							})
						: await uploadDocument(buffer, {
								folder: 'documents',
								originalFilename: file.name,
								contentType: file.type,
								maxBytes
							});

		return json({
			file: {
				key: uploaded.key,
				url: uploaded.url,
				name: file.name,
				size: file.size,
				lastModified: new Date().toISOString(),
				type,
				...('blurhash' in uploaded ? { blurhash: uploaded.blurhash } : {})
			}
		});
	} catch (e) {
		if (e instanceof StorageValidationError) throw error(400, e.message);
		if (e && typeof e === 'object' && 'status' in e) throw e;
		log.error('Failed to upload media file:', e);
		throw error(500, 'Не удалось загрузить файл');
	}
};
