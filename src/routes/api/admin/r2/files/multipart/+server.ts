import { error, json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { createLogger } from '$lib/shared/lib/logger';
import { requireAdmin } from '$lib/server/admin';
import { db } from '$lib/server/db';
import { books, volumes } from '$lib/server/db/schema';
import { DEFAULT_UPLOAD_SETTINGS, loadUploadSettings } from '$lib/server/site-settings';
import {
	StorageValidationError,
	abortMultipartUpload,
	completeMultipartUpload,
	createMultipartUpload,
	deleteFromStorage,
	getMediaObjectSize,
	getPresignedMultipartPartUrls,
	isSafeMultipartKey,
	uploadMultipartPart,
	type MediaType
} from '$lib/server/storage/r2';
import { normalizeTags, registerMediaAsset } from '$lib/server/storage/media-catalog';
import { requireJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const multipartBodySchema = z.looseObject({
	action: z.unknown().optional(),
	type: z.unknown().optional(),
	originalName: z.unknown().optional(),
	totalSize: z.unknown().optional(),
	headBase64: z.unknown().optional(),
	folder: z.unknown().optional(),
	uploadId: z.unknown().optional(),
	key: z.unknown().optional(),
	contentType: z.unknown().optional(),
	bookId: z.unknown().optional(),
	volumeId: z.unknown().optional(),
	alt: z.unknown().optional(),
	tags: z.unknown().optional(),
	parts: z.unknown().optional()
});

const log = createLogger('AdminR2Multipart');

const MULTIPART_TYPES = new Set<Exclude<MediaType, 'image'>>(['audio', 'video', 'document']);
// 8 MB parts stay well under Cloudflare's 100 MB request cap (and above
// R2/S3's 5 MB minimum part size), enabling 4x parallel pipelining with low RAM.
const MULTIPART_PART_BYTES = 8 * 1024 * 1024;
const MAX_PART_BYTES = 20 * 1024 * 1024;
const MAX_PARTS = 1000;

function parseMultipartType(value: unknown): Exclude<MediaType, 'image'> {
	if (typeof value !== 'string' || !MULTIPART_TYPES.has(value as Exclude<MediaType, 'image'>)) {
		throw error(400, 'Чанковая загрузка поддерживается для аудио, видео и документов');
	}
	return value as Exclude<MediaType, 'image'>;
}

function limitsFor(
	settings: Awaited<ReturnType<typeof loadUploadSettings>>
): Record<Exclude<MediaType, 'image'>, number> {
	return {
		audio: settings.audioMaxBytes,
		video: settings.videoMaxBytes,
		document: settings.documentMaxBytes
	};
}

function parseUploadId(value: unknown): string {
	if (typeof value !== 'string' || !value.trim() || value.length > 512) {
		throw error(400, 'Некорректный идентификатор загрузки');
	}
	return value.trim();
}

function parseKey(value: unknown): string {
	if (typeof value !== 'string' || !isSafeMultipartKey(value)) {
		throw error(400, 'Некорректный ключ файла');
	}
	return value;
}

async function rollbackCompletedObject(key: string): Promise<void> {
	try {
		await deleteFromStorage(key);
	} catch (cleanupError) {
		log.warn('Failed to remove multipart object after validation error:', cleanupError);
	}
}

/** Ensures a book/volume parent reference exists and that the volume belongs to the book. */
async function resolveMultipartParents(
	bookId: string | null,
	volumeId: string | null
): Promise<{ bookId: string | null; volumeId: string | null }> {
	if (bookId && bookId.length > 128) throw error(400, 'Некорректный идентификатор книги');
	if (volumeId && volumeId.length > 128) throw error(400, 'Некорректный идентификатор тома');
	let resolvedBookId = bookId;
	if (volumeId) {
		const [volume] = await db
			.select({ id: volumes.id, bookId: volumes.bookId })
			.from(volumes)
			.where(eq(volumes.id, volumeId))
			.limit(1);
		if (!volume) throw error(400, 'Указанный том не найден');
		if (bookId && volume.bookId !== bookId) {
			throw error(400, 'Указанный том не относится к выбранной книге');
		}
		if (!resolvedBookId) resolvedBookId = volume.bookId;
	}
	if (resolvedBookId) {
		const [book] = await db
			.select({ id: books.id })
			.from(books)
			.where(eq(books.id, resolvedBookId))
			.limit(1);
		if (!book) throw error(400, 'Указанная книга не найдена');
	}
	return { bookId: resolvedBookId, volumeId };
}

export const POST: RequestHandler = async ({ locals, request }) => {
	requireAdmin(locals);

	const body = await requireJsonBody(request, multipartBodySchema);

	const action = typeof body.action === 'string' ? body.action : '';

	if (action === 'init') {
		const type = parseMultipartType(body.type);
		const originalName = typeof body.originalName === 'string' ? body.originalName.trim() : '';
		const totalSize = Number(body.totalSize);
		if (!originalName || !Number.isFinite(totalSize) || totalSize <= 0) {
			throw error(400, 'Некорректные метаданные файла');
		}
		const limits = await loadUploadSettings().catch(() => ({ ...DEFAULT_UPLOAD_SETTINGS }));
		const maxBytes = limitsFor(limits)[type];
		if (totalSize > maxBytes) {
			throw error(413, 'Файл больше ' + Math.round(maxBytes / 1024 / 1024) + ' МБ');
		}

		const headBase64 = typeof body.headBase64 === 'string' ? body.headBase64.slice(0, 512) : '';
		const headBytes = headBase64 ? Buffer.from(headBase64, 'base64') : Buffer.alloc(0);
		const folder = typeof body.folder === 'string' ? body.folder.trim() || null : null;

		try {
			const created = await createMultipartUpload({
				type,
				folder,
				originalName,
				totalSize,
				maxBytes,
				headBytes
			});
			if (!created) {
				return json({ mode: 'single' });
			}
			const totalParts = Math.ceil(totalSize / MULTIPART_PART_BYTES);
			const directPartUrls = await getPresignedMultipartPartUrls({
				key: created.key,
				uploadId: created.uploadId,
				totalParts
			});
			return json({
				mode: 'multipart',
				uploadId: created.uploadId,
				key: created.key,
				contentType: created.contentType,
				folder: created.folder,
				partSize: MULTIPART_PART_BYTES,
				directPartUrls
			});
		} catch (e) {
			if (e instanceof StorageValidationError) throw error(400, e.message);
			if (e && typeof e === 'object' && 'status' in e) throw e;
			log.error('Failed to init multipart upload:', e);
			throw error(500, 'Не удалось начать загрузку файла');
		}
	}

	if (action === 'complete') {
		const type = parseMultipartType(body.type);
		const uploadId = parseUploadId(body.uploadId);
		const key = parseKey(body.key);
		const originalName =
			typeof body.originalName === 'string' && body.originalName.trim()
				? body.originalName.trim().slice(0, 255)
				: key.split('/').pop() || 'file';
		const contentType =
			typeof body.contentType === 'string' && body.contentType.trim()
				? body.contentType.trim().slice(0, 120)
				: null;
		const totalSize = Math.max(0, Math.trunc(Number(body.totalSize) || 0));
		const folder = typeof body.folder === 'string' ? body.folder.trim() || null : null;
		const bookId = typeof body.bookId === 'string' ? body.bookId.trim() || null : null;
		const volumeId = typeof body.volumeId === 'string' ? body.volumeId.trim() || null : null;
		const parents = await resolveMultipartParents(bookId, volumeId);
		const alt = typeof body.alt === 'string' ? body.alt.trim() || null : null;
		const tags = normalizeTags(body.tags);

		if (!Array.isArray(body.parts) || body.parts.length === 0 || body.parts.length > MAX_PARTS) {
			throw error(400, 'Некорректный список частей файла');
		}
		const parts: Array<{ partNumber: number; etag: string }> = [];
		for (const item of body.parts) {
			const partNumber = Number((item as { partNumber?: unknown })?.partNumber);
			const etag = (item as { etag?: unknown })?.etag;
			if (
				!Number.isInteger(partNumber) ||
				partNumber < 1 ||
				partNumber > 10_000 ||
				typeof etag !== 'string' ||
				!etag.trim()
			) {
				throw error(400, 'Некорректные данные части файла');
			}
			parts.push({ partNumber, etag: etag.trim() });
		}

		try {
			const limits = await loadUploadSettings().catch(() => ({ ...DEFAULT_UPLOAD_SETTINGS }));
			const maxBytes = limitsFor(limits)[type];
			const completed = await completeMultipartUpload({ key, uploadId, parts });
			// Never trust the client-declared totalSize: read the stored object size
			// and use it for both the limits check and media_assets.size_bytes.
			let actualSize: number;
			try {
				actualSize = await getMediaObjectSize(completed.key);
			} catch (sizeError) {
				await rollbackCompletedObject(completed.key);
				throw sizeError;
			}
			if (actualSize <= 0) {
				await rollbackCompletedObject(completed.key);
				throw error(400, 'Загруженный файл пуст');
			}
			if (actualSize > maxBytes) {
				await rollbackCompletedObject(completed.key);
				throw error(413, 'Файл больше ' + Math.round(maxBytes / 1024 / 1024) + ' МБ');
			}
			if (totalSize > 0 && actualSize !== totalSize) {
				await rollbackCompletedObject(completed.key);
				throw error(400, 'Размер загруженного файла не совпадает с заявленным');
			}
			const file = await registerMediaAsset({
				key: completed.key,
				url: completed.url,
				type,
				folder,
				originalName,
				mimeType: contentType,
				sizeBytes: actualSize,
				alt,
				tags,
				bookId: parents.bookId,
				volumeId: parents.volumeId,
				uploadedBy: locals.user?.id ?? null
			});
			return json({ file });
		} catch (e) {
			if (e instanceof StorageValidationError) throw error(400, e.message);
			if (e && typeof e === 'object' && 'status' in e) throw e;
			log.error('Failed to complete multipart upload:', e);
			throw error(500, 'Не удалось завершить загрузку файла');
		}
	}

	if (action === 'abort') {
		const uploadId = parseUploadId(body.uploadId);
		const key = parseKey(body.key);
		await abortMultipartUpload({ key, uploadId });
		return json({ ok: true });
	}

	throw error(400, 'Неизвестное действие');
};

export const PUT: RequestHandler = async ({ locals, request, url }) => {
	requireAdmin(locals);

	const uploadId = parseUploadId(url.searchParams.get('uploadId'));
	const key = parseKey(url.searchParams.get('key'));
	const partNumber = Number(url.searchParams.get('partNumber'));
	if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > 10_000) {
		throw error(400, 'Некорректный номер части');
	}

	const declaredLength = Number(request.headers.get('content-length') ?? '0');
	if (Number.isFinite(declaredLength) && declaredLength > MAX_PART_BYTES) {
		throw error(413, 'Размер части превышает лимит');
	}

	const body = Buffer.from(await request.arrayBuffer());
	if (body.byteLength === 0) {
		throw error(400, 'Пустая часть файла');
	}
	if (body.byteLength > MAX_PART_BYTES) {
		throw error(413, 'Размер части превышает лимит');
	}

	try {
		const uploaded = await uploadMultipartPart({ key, uploadId, partNumber, body });
		return json(uploaded);
	} catch (e) {
		if (e instanceof StorageValidationError) throw error(400, e.message);
		if (e && typeof e === 'object' && 'status' in e) throw e;
		log.error(`Failed to upload part ${partNumber} for ${key}:`, e);
		throw error(500, 'Не удалось загрузить часть файла');
	}
};
