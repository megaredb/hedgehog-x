import {
	S3Client,
	PutObjectCommand,
	DeleteObjectCommand,
	GetObjectCommand,
	ListObjectsV2Command,
	CreateMultipartUploadCommand,
	UploadPartCommand,
	CompleteMultipartUploadCommand,
	AbortMultipartUploadCommand,
	HeadObjectCommand
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import sharp from 'sharp';
import { encode } from 'blurhash';
import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createLogger } from '$lib/logger';
import { loadMediaSettings, loadMirrors } from '$lib/server/site-settings';

const dynamicPrivate = await import('$env/dynamic/private').catch(() => ({ env: process.env }));
const env = dynamicPrivate.env;

const log = createLogger('R2Storage');

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 500 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024;

const ALLOWED_AUDIO_EXTENSIONS = new Set(['.mp3', '.m4a', '.mp4', '.ogg', '.opus', '.wav', '.aac']);
const ALLOWED_VIDEO_EXTENSIONS = new Set(['.webm', '.mp4', '.mov', '.m4v']);
const ALLOWED_DOCUMENT_EXTENSIONS = new Set([
	'.pdf',
	'.doc',
	'.docx',
	'.xls',
	'.xlsx',
	'.ppt',
	'.pptx',
	'.txt',
	'.csv',
	'.zip',
	'.epub',
	'.tgs'
]);

const AUDIO_CONTENT_TYPES: Record<string, string> = {
	'.mp3': 'audio/mpeg',
	'.m4a': 'audio/mp4',
	'.mp4': 'audio/mp4',
	'.ogg': 'audio/ogg',
	'.opus': 'audio/opus',
	'.wav': 'audio/wav',
	'.aac': 'audio/aac'
};

const VIDEO_CONTENT_TYPES: Record<string, string> = {
	'.webm': 'video/webm',
	'.mp4': 'video/mp4',
	'.mov': 'video/quicktime',
	'.m4v': 'video/x-m4v'
};

export function audioContentTypeForExt(ext: string): string {
	return AUDIO_CONTENT_TYPES[ext.toLowerCase()] ?? 'audio/mpeg';
}

export function videoContentTypeForExt(ext: string): string {
	return VIDEO_CONTENT_TYPES[ext.toLowerCase()] ?? 'video/mp4';
}

export function resolveLocalUploadPath(rootDir: string, relativeKey: string): string | null {
	if (!relativeKey || relativeKey.includes('\0') || relativeKey.includes('\\')) return null;
	if (path.isAbsolute(relativeKey) || relativeKey.startsWith('/')) return null;
	const segments = relativeKey.split('/');
	if (segments.some((seg) => seg === '' || seg === '.' || seg === '..')) return null;

	const root = path.resolve(rootDir);
	const resolved = path.resolve(root, ...segments);
	if (!resolved.startsWith(root + path.sep)) return null;
	return resolved;
}

export class StorageValidationError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'StorageValidationError';
	}
}

function isProduction(): boolean {
	return process.env.NODE_ENV === 'production';
}

export function parseR2DeleteAllowed(rawValue: string | undefined, production: boolean): boolean {
	const normalized = rawValue?.trim().toLowerCase();
	if (normalized === 'true' || normalized === '1') return true;
	if (normalized === 'false' || normalized === '0') return false;
	return production;
}

export function isR2DeleteAllowed(): boolean {
	return parseR2DeleteAllowed(env.R2_ALLOW_DELETE ?? process.env.R2_ALLOW_DELETE, isProduction());
}

function isSupportedImage(buffer: Buffer): boolean {
	return (
		(buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) ||
		(buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) ||
		(buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
			buffer.subarray(8, 12).toString('ascii') === 'WEBP') ||
		buffer.subarray(0, 3).toString('ascii') === 'GIF'
	);
}

function isSupportedAudio(buffer: Buffer): boolean {
	const ascii = buffer.subarray(0, 12).toString('ascii');
	return (
		ascii.startsWith('ID3') ||
		(buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0) ||
		ascii.startsWith('OggS') ||
		ascii.startsWith('RIFF') ||
		ascii.slice(4, 8) === 'ftyp'
	);
}

export interface UploadImageResult {
	url: string;
	key: string;
	blurhash: string;
	themeColor: string;
	width: number;
	height: number;
	sizeBytes: number;
	mimeType: string;
	contentHash: string;
}

export interface UploadAudioResult {
	url: string;
	key: string;
	sizeBytes: number;
	mimeType: string;
	contentHash: string;
}

export interface UploadVideoResult {
	url: string;
	key: string;
	sizeBytes: number;
	mimeType: string;
	contentHash: string;
}

export const MEDIA_FOLDERS = [
	'books',
	'volumes',
	'illustrations',
	'home',
	'audio',
	'video',
	'ads',
	'documents',
	'broadcasts',
	'avatars',
	'library'
] as const;

export type MediaFolder = (typeof MEDIA_FOLDERS)[number];

export function sanitizeMediaFolder(
	raw: string | null | undefined,
	fallback: MediaFolder = 'library'
): MediaFolder {
	const cleaned = (raw ?? '').trim().toLowerCase();
	return (MEDIA_FOLDERS as readonly string[]).includes(cleaned)
		? (cleaned as MediaFolder)
		: fallback;
}

export function folderFromKey(key: string): string {
	const first = key.split('/')[0]?.trim().toLowerCase();
	return first || 'library';
}

export function computeContentHash(buffer: Buffer): string {
	return createHash('sha256').update(buffer).digest('hex');
}

function isSupportedVideo(buffer: Buffer): boolean {
	if (buffer.length < 12) return false;
	const ascii = buffer.subarray(0, 12).toString('ascii');
	return (
		(buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) ||
		ascii.slice(4, 8) === 'ftyp'
	);
}

/** Fetches an object for the local media proxy (including byte ranges for audio seeking). */
export async function getMediaObject(key: string, range?: string) {
	const r2 = getS3Client();
	if (!r2) return null;
	return r2.client.send(
		new GetObjectCommand({
			Bucket: r2.bucket,
			Key: key,
			...(range ? { Range: range } : {})
		})
	);
}

const MEDIA_PROXY_BASE = '/api/media';

/** Direct-to-R2 fallback used when the public CDN does not have an object. */
export async function getPresignedMediaUrl(
	key: string,
	expiresIn = 6 * 60 * 60
): Promise<string | null> {
	const r2 = getS3Client();
	if (!r2) return null;
	try {
		return await getSignedUrl(r2.client, new GetObjectCommand({ Bucket: r2.bucket, Key: key }), {
			expiresIn
		});
	} catch (error) {
		log.warn('Failed to presign media URL:', error);
		return null;
	}
}

/**
 * Stores media as canonical /api/media URLs so the admin "Через сайт" toggle
 * can switch existing files between the proxy and a direct CDN redirect.
 * A relative R2_PUBLIC_URL (e.g. /api/media) is kept as the base; an absolute
 * CDN URL is intentionally not baked into stored content because that would
 * bypass the toggle for every later request.
 */
async function publicMediaUrl(publicUrl: string, key: string): Promise<string> {
	const base = publicUrl.startsWith('/') ? publicUrl.replace(/\/$/, '') : MEDIA_PROXY_BASE;
	const encodedKey = key.split('/').map(encodeURIComponent).join('/');
	return `${base}/${encodedKey}`;
}

let cachedS3ConfigKey = '';
let cachedS3Client: { client: S3Client; bucket: string; publicUrl: string } | null = null;

export function getS3Client(): { client: S3Client; bucket: string; publicUrl: string } | null {
	const accountId = env.R2_ACCOUNT_ID;
	const accessKeyId = env.R2_ACCESS_KEY_ID;
	const secretAccessKey = env.R2_SECRET_ACCESS_KEY;
	const bucket = env.R2_BUCKET_NAME;
	const publicUrl = env.R2_PUBLIC_URL;

	if (!accountId || !accessKeyId || !secretAccessKey || !bucket || !publicUrl) {
		return null;
	}

	const normalizedPublicUrl = publicUrl.replace(/\/$/, '');
	const configKey = `${accountId}|${accessKeyId}|${secretAccessKey}|${bucket}|${normalizedPublicUrl}`;
	if (cachedS3Client && cachedS3ConfigKey === configKey) {
		return cachedS3Client;
	}

	const client = new S3Client({
		region: 'auto',
		endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
		forcePathStyle: true,
		credentials: {
			accessKeyId,
			secretAccessKey
		}
	});

	cachedS3ConfigKey = configKey;
	cachedS3Client = { client, bucket, publicUrl: normalizedPublicUrl };
	return cachedS3Client;
}

const R2_UPLOAD_TIMEOUT_MS = 120_000;
const R2_CONTROL_TIMEOUT_MS = 30_000;

async function putBuffer(
	key: string,
	body: Buffer,
	contentType: string,
	label: string
): Promise<string> {
	const r2 = getS3Client();
	if (r2) {
		log.info(`Uploading ${label} to R2 bucket ${r2.bucket}: ${key}`);
		await r2.client.send(
			new PutObjectCommand({
				Bucket: r2.bucket,
				Key: key,
				Body: body,
				ContentType: contentType
			}),
			{ abortSignal: AbortSignal.timeout(R2_UPLOAD_TIMEOUT_MS) }
		);
		return await publicMediaUrl(r2.publicUrl, key);
	}

	if (isProduction()) {
		throw new Error('R2 is not configured; uploads are disabled in production');
	}

	const uploadRoot = process.env.LOCAL_UPLOAD_DIR ?? 'static/uploads';
	const localFilePath = resolveLocalUploadPath(uploadRoot, key);
	if (!localFilePath) {
		throw new StorageValidationError('Invalid upload path');
	}
	await fs.mkdir(path.dirname(localFilePath), { recursive: true });
	await fs.writeFile(localFilePath, body);
	log.info(`Saved ${label} locally (fallback): ${localFilePath}`);
	return `/uploads/${key}`;
}

/**
 * Converts image buffer to WebP format, generates a BlurHash string,
 * and uploads the image to Cloudflare R2 (or fallback local directory if R2 is not configured).
 */
export async function uploadImage(
	buffer: Buffer,
	options: { folder?: string; filenamePrefix?: string; maxBytes?: number } = {}
): Promise<UploadImageResult> {
	if (buffer.length === 0 || buffer.length > (options.maxBytes ?? MAX_IMAGE_BYTES)) {
		throw new StorageValidationError('Image must be between 1 byte and 15 MB');
	}
	if (!isSupportedImage(buffer)) {
		throw new StorageValidationError('Unsupported image format (PNG, JPEG, WebP, GIF only)');
	}

	const folder = options.folder ?? 'images';
	const prefix = options.filenamePrefix ? `${options.filenamePrefix}-` : '';
	const key = `${folder}/${prefix}${randomUUID()}.webp`;

	// 1. Process image to WebP
	const image = sharp(buffer);
	const metadata = await image.metadata();
	const width = metadata.width ?? 0;
	const height = metadata.height ?? 0;

	const webpBuffer = await sharp(buffer).webp({ quality: 85, effort: 4 }).toBuffer();
	const contentHash = computeContentHash(buffer);

	// 2. Compute BlurHash and Dominant Theme Color via Sharp
	let blurhash = '';
	let themeColor = '101828';
	try {
		const stats = await sharp(buffer).stats();
		if (stats.dominant) {
			themeColor = [stats.dominant.r, stats.dominant.g, stats.dominant.b]
				.map((x) => Math.round(x).toString(16).padStart(2, '0'))
				.join('');
		}
	} catch {
		// ignore stats failure
	}

	try {
		const { data, info } = await sharp(buffer)
			.resize(32, 32, { fit: 'inside' })
			.ensureAlpha()
			.raw()
			.toBuffer({ resolveWithObject: true });

		blurhash = encode(new Uint8ClampedArray(data), info.width, info.height, 4, 3);
	} catch (e) {
		log.warn(`Failed to generate blurhash: ${e instanceof Error ? e.message : String(e)}`);
	}

	// 3. Upload to R2 or fallback local static folder
	const url = await putBuffer(key, webpBuffer, 'image/webp', 'image');
	return {
		url,
		key,
		blurhash,
		themeColor,
		width,
		height,
		sizeBytes: webpBuffer.byteLength,
		mimeType: 'image/webp',
		contentHash
	};
}

/** Upload a Telegram static sticker WebP byte-for-byte, without re-encoding it. */
export async function uploadStickerWebp(
	buffer: Buffer,
	options: {
		folder?: string;
		filenamePrefix?: string;
		maxBytes?: number;
		width?: number | null;
		height?: number | null;
	} = {}
): Promise<UploadImageResult> {
	if (buffer.length === 0 || buffer.length > (options.maxBytes ?? MAX_IMAGE_BYTES)) {
		throw new StorageValidationError('Image must be between 1 byte and 15 MB');
	}
	if (
		buffer.length < 12 ||
		buffer.subarray(0, 4).toString('ascii') !== 'RIFF' ||
		buffer.subarray(8, 12).toString('ascii') !== 'WEBP'
	) {
		throw new StorageValidationError('Unsupported image format (WebP expected)');
	}
	const folder = options.folder ?? 'images';
	const prefix = options.filenamePrefix ? `${options.filenamePrefix}-` : '';
	const key = `${folder}/${prefix}${randomUUID()}.webp`;
	const contentHash = computeContentHash(buffer);
	const url = await putBuffer(key, buffer, 'image/webp', 'image');
	return {
		url,
		key,
		blurhash: '',
		themeColor: '101828',
		width: options.width ?? 0,
		height: options.height ?? 0,
		sizeBytes: buffer.length,
		mimeType: 'image/webp',
		contentHash
	};
}

/**
 * Uploads an audio buffer to Cloudflare R2 (or fallback local directory).
 */
export async function uploadAudio(
	buffer: Buffer,
	options: {
		originalFilename?: string;
		contentType?: string;
		folder?: string;
		maxBytes?: number;
	} = {}
): Promise<UploadAudioResult> {
	if (buffer.length === 0 || buffer.length > (options.maxBytes ?? MAX_AUDIO_BYTES)) {
		throw new StorageValidationError('Audio must be between 1 byte and 500 MB');
	}
	if (!isSupportedAudio(buffer)) {
		throw new StorageValidationError('Unsupported audio format');
	}

	const folder = options.folder ?? 'audio';
	const rawExt = options.originalFilename
		? path.extname(options.originalFilename).toLowerCase()
		: '.mp3';
	const safeExt = ALLOWED_AUDIO_EXTENSIONS.has(rawExt) ? rawExt : '.mp3';
	const key = `${folder}/${randomUUID()}${safeExt}`;
	const contentType = audioContentTypeForExt(safeExt);
	const contentHash = computeContentHash(buffer);

	const url = await putBuffer(key, buffer, contentType, 'audio');
	return {
		url,
		key,
		sizeBytes: buffer.byteLength,
		mimeType: contentType,
		contentHash
	};
}

/**
 * Uploads a background video to Cloudflare R2 (or fallback local directory).
 */
export async function uploadVideo(
	buffer: Buffer,
	options: {
		originalFilename?: string;
		contentType?: string;
		folder?: string;
		maxBytes?: number;
	} = {}
): Promise<UploadVideoResult> {
	if (buffer.length === 0 || buffer.length > (options.maxBytes ?? MAX_VIDEO_BYTES)) {
		throw new StorageValidationError('Video must be between 1 byte and 100 MB');
	}
	if (!isSupportedVideo(buffer)) {
		throw new StorageValidationError('Unsupported video format');
	}

	const folder = options.folder ?? 'video';
	const rawExt = options.originalFilename
		? path.extname(options.originalFilename).toLowerCase()
		: '.mp4';
	const safeExt = ALLOWED_VIDEO_EXTENSIONS.has(rawExt) ? rawExt : '.mp4';
	const key = `${folder}/${randomUUID()}${safeExt}`;
	const contentType = videoContentTypeForExt(safeExt);
	const contentHash = computeContentHash(buffer);

	const url = await putBuffer(key, buffer, contentType, 'video');
	return {
		url,
		key,
		sizeBytes: buffer.byteLength,
		mimeType: contentType,
		contentHash
	};
}

/** Uploads a document to R2/local storage. */
export async function uploadDocument(
	buffer: Buffer,
	options: {
		originalFilename?: string;
		contentType?: string;
		folder?: string;
		maxBytes?: number;
	} = {}
): Promise<UploadVideoResult> {
	if (buffer.length === 0 || buffer.length > (options.maxBytes ?? MAX_DOCUMENT_BYTES)) {
		throw new StorageValidationError('Document must be between 1 byte and 25 MB');
	}
	const folder = options.folder ?? 'documents';
	const rawExt = options.originalFilename
		? path.extname(options.originalFilename).toLowerCase()
		: '';
	if (!ALLOWED_DOCUMENT_EXTENSIONS.has(rawExt)) {
		throw new StorageValidationError('Unsupported document format');
	}
	const key = folder + '/' + randomUUID() + rawExt;
	// Never trust a browser-supplied MIME for documents; the extension is
	// validated above, so serve the matching fixed content type.
	const contentType = DOCUMENT_CONTENT_TYPES[rawExt] ?? 'application/octet-stream';
	const contentHash = computeContentHash(buffer);
	const url = await putBuffer(key, buffer, contentType, 'document');
	return {
		url,
		key,
		sizeBytes: buffer.byteLength,
		mimeType: contentType,
		contentHash
	};
}

export type MediaType = 'image' | 'audio' | 'video' | 'document';

export interface MediaLibraryFile {
	id?: string;
	key: string;
	url: string;
	name: string;
	size: number;
	lastModified: string | null;
	type: MediaType;
	folder?: string;
	mimeType?: string | null;
	width?: number | null;
	height?: number | null;
	blurhash?: string | null;
	themeColor?: string | null;
	durationSeconds?: number | null;
	alt?: string | null;
	tags?: string[];
	bookId?: string | null;
	volumeId?: string | null;
	usedIn?: Array<{ kind: string; id: string; label: string }>;
	deduplicated?: boolean;
}

const IMAGE_EXTENSIONS = new Set(['.webp', '.jpg', '.jpeg', '.png', '.gif', '.avif']);
const AUDIO_EXTENSIONS = new Set(['.mp3', '.m4a', '.ogg', '.opus', '.wav', '.aac']);
const VIDEO_EXTENSIONS = new Set(['.webm', '.mp4', '.mov', '.m4v']);
const DOCUMENT_CONTENT_TYPES: Record<string, string> = {
	'.pdf': 'application/pdf',
	'.doc': 'application/msword',
	'.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
	'.xls': 'application/vnd.ms-excel',
	'.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
	'.ppt': 'application/vnd.ms-powerpoint',
	'.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
	'.txt': 'text/plain; charset=utf-8',
	'.csv': 'text/csv; charset=utf-8',
	'.zip': 'application/zip',
	'.epub': 'application/epub+zip',
	'.tgs': 'application/x-tgsticker'
};

const DOCUMENT_EXTENSIONS = new Set([
	'.pdf',
	'.doc',
	'.docx',
	'.xls',
	'.xlsx',
	'.ppt',
	'.pptx',
	'.txt',
	'.csv',
	'.zip',
	'.epub',
	'.tgs'
]);

export function mediaTypeForKey(key: string): MediaType | null {
	const ext = path.extname(key).toLowerCase();
	if (IMAGE_EXTENSIONS.has(ext)) return 'image';
	if (AUDIO_EXTENSIONS.has(ext)) return 'audio';
	if (ext === '.mp4' && key.startsWith('audio/')) return 'audio';
	if (VIDEO_EXTENSIONS.has(ext)) return 'video';
	if (DOCUMENT_EXTENSIONS.has(ext)) return 'document';
	return null;
}

export async function getMediaUrl(key: string): Promise<string> {
	const r2 = getS3Client();
	if (!r2) return `/uploads/${key}`;
	return publicMediaUrl(r2.publicUrl, key);
}

const SAFE_MULTIPART_KEY_RE =
	/^([a-z0-9-]+)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]{1,8}$/i;

export function isSafeMultipartKey(key: string): boolean {
	const match = SAFE_MULTIPART_KEY_RE.exec(key);
	if (!match) return false;
	return (MEDIA_FOLDERS as readonly string[]).includes(match[1].toLowerCase());
}

export function resolveMultipartTarget(params: {
	type: Exclude<MediaType, 'image'>;
	folder?: string | null;
	originalName: string;
	totalSize: number;
	maxBytes: number;
	headBytes: Buffer;
}): { key: string; contentType: string; folder: MediaFolder } {
	if (
		!Number.isFinite(params.totalSize) ||
		params.totalSize <= 0 ||
		params.totalSize > params.maxBytes
	) {
		throw new StorageValidationError(
			'Файл больше ' + Math.round(params.maxBytes / 1024 / 1024) + ' МБ'
		);
	}

	const defaultFolder: MediaFolder =
		params.type === 'audio' ? 'audio' : params.type === 'video' ? 'video' : 'documents';
	const folder = sanitizeMediaFolder(params.folder, defaultFolder);
	const rawExt = params.originalName ? path.extname(params.originalName).toLowerCase() : '';

	if (params.type === 'audio') {
		if (params.headBytes.length >= 4 && !isSupportedAudio(params.headBytes)) {
			throw new StorageValidationError('Unsupported audio format');
		}
		const safeExt = ALLOWED_AUDIO_EXTENSIONS.has(rawExt) ? rawExt : '.mp3';
		return {
			key: `${folder}/${randomUUID()}${safeExt}`,
			contentType: audioContentTypeForExt(safeExt),
			folder
		};
	}

	if (params.type === 'video') {
		if (params.headBytes.length >= 12 && !isSupportedVideo(params.headBytes)) {
			throw new StorageValidationError('Unsupported video format');
		}
		const safeExt = ALLOWED_VIDEO_EXTENSIONS.has(rawExt) ? rawExt : '.mp4';
		return {
			key: `${folder}/${randomUUID()}${safeExt}`,
			contentType: videoContentTypeForExt(safeExt),
			folder
		};
	}

	if (!ALLOWED_DOCUMENT_EXTENSIONS.has(rawExt)) {
		throw new StorageValidationError('Unsupported document format');
	}
	return {
		key: `${folder}/${randomUUID()}${rawExt}`,
		contentType: DOCUMENT_CONTENT_TYPES[rawExt] ?? 'application/octet-stream',
		folder
	};
}

export async function createMultipartUpload(params: {
	type: Exclude<MediaType, 'image'>;
	folder?: string | null;
	originalName: string;
	totalSize: number;
	maxBytes: number;
	headBytes: Buffer;
}): Promise<{ uploadId: string; key: string; contentType: string; folder: MediaFolder } | null> {
	const r2 = getS3Client();
	if (!r2) {
		if (isProduction()) {
			throw new Error('R2 is not configured; uploads are disabled in production');
		}
		return null;
	}

	const target = resolveMultipartTarget(params);
	log.info(`Starting multipart upload to R2 bucket ${r2.bucket}: ${target.key}`);
	const created = await r2.client.send(
		new CreateMultipartUploadCommand({
			Bucket: r2.bucket,
			Key: target.key,
			ContentType: target.contentType
		}),
		{ abortSignal: AbortSignal.timeout(R2_CONTROL_TIMEOUT_MS) }
	);
	if (!created.UploadId) {
		throw new Error('R2 did not return UploadId for multipart upload');
	}
	return {
		uploadId: created.UploadId,
		key: target.key,
		contentType: target.contentType,
		folder: target.folder
	};
}

export async function getPresignedMultipartPartUrls(params: {
	key: string;
	uploadId: string;
	totalParts: number;
	expiresIn?: number;
}): Promise<string[] | null> {
	if (!isSafeMultipartKey(params.key) || params.totalParts < 1 || params.totalParts > 1000) {
		return null;
	}
	const r2 = getS3Client();
	if (!r2) return null;
	const expiresIn = params.expiresIn ?? 3600;
	try {
		return await Promise.all(
			Array.from({ length: params.totalParts }, (_, idx) =>
				getSignedUrl(
					r2.client,
					new UploadPartCommand({
						Bucket: r2.bucket,
						Key: params.key,
						UploadId: params.uploadId,
						PartNumber: idx + 1
					}),
					{ expiresIn }
				)
			)
		);
	} catch (error) {
		log.warn(`Failed to presign multipart URLs for ${params.key}:`, error);
		return null;
	}
}

export async function uploadMultipartPart(params: {
	key: string;
	uploadId: string;
	partNumber: number;
	body: Buffer;
}): Promise<{ partNumber: number; etag: string }> {
	if (!isSafeMultipartKey(params.key)) {
		throw new StorageValidationError('Некорректный ключ файла');
	}
	const r2 = getS3Client();
	if (!r2) {
		throw new Error('R2 is not configured; multipart uploads are unavailable');
	}
	const uploaded = await r2.client.send(
		new UploadPartCommand({
			Bucket: r2.bucket,
			Key: params.key,
			UploadId: params.uploadId,
			PartNumber: params.partNumber,
			Body: params.body
		}),
		{ abortSignal: AbortSignal.timeout(R2_UPLOAD_TIMEOUT_MS) }
	);
	if (!uploaded.ETag) {
		throw new Error(`R2 did not return ETag for part ${params.partNumber}`);
	}
	return { partNumber: params.partNumber, etag: uploaded.ETag };
}

export async function completeMultipartUpload(params: {
	key: string;
	uploadId: string;
	parts: Array<{ partNumber: number; etag: string }>;
}): Promise<{ url: string; key: string }> {
	if (!isSafeMultipartKey(params.key)) {
		throw new StorageValidationError('Некорректный ключ файла');
	}
	const r2 = getS3Client();
	if (!r2) {
		throw new Error('R2 is not configured; multipart uploads are unavailable');
	}
	const sortedParts = [...params.parts].sort((a, b) => a.partNumber - b.partNumber);
	await r2.client.send(
		new CompleteMultipartUploadCommand({
			Bucket: r2.bucket,
			Key: params.key,
			UploadId: params.uploadId,
			MultipartUpload: {
				Parts: sortedParts.map((part) => ({
					PartNumber: part.partNumber,
					ETag: part.etag
				}))
			}
		}),
		{ abortSignal: AbortSignal.timeout(R2_CONTROL_TIMEOUT_MS) }
	);
	const url = await publicMediaUrl(r2.publicUrl, params.key);
	return { url, key: params.key };
}

/** Reads the actual stored object size after an upload instead of trusting the client. */
export async function getMediaObjectSize(key: string): Promise<number> {
	if (!isSafeMultipartKey(key)) {
		throw new StorageValidationError('Некорректный ключ файла');
	}
	const r2 = getS3Client();
	if (!r2) {
		throw new Error('R2 is not configured; multipart uploads are unavailable');
	}
	const head = await r2.client.send(new HeadObjectCommand({ Bucket: r2.bucket, Key: key }), {
		abortSignal: AbortSignal.timeout(R2_CONTROL_TIMEOUT_MS)
	});
	const size = Number(head.ContentLength);
	if (!Number.isFinite(size) || size < 0) {
		throw new Error('R2 did not return the stored object size');
	}
	return size;
}

export async function abortMultipartUpload(params: {
	key: string;
	uploadId: string;
}): Promise<void> {
	if (!isSafeMultipartKey(params.key)) return;
	const r2 = getS3Client();
	if (!r2) return;
	try {
		await r2.client.send(
			new AbortMultipartUploadCommand({
				Bucket: r2.bucket,
				Key: params.key,
				UploadId: params.uploadId
			}),
			{ abortSignal: AbortSignal.timeout(R2_CONTROL_TIMEOUT_MS) }
		);
	} catch (error) {
		log.warn(`Failed to abort multipart upload ${params.key}:`, error);
	}
}

async function localMediaFiles(root: string, prefix = ''): Promise<MediaLibraryFile[]> {
	const current = path.join(root, prefix);
	let entries: import('node:fs').Dirent[];
	try {
		entries = await fs.readdir(current, { withFileTypes: true });
	} catch {
		return [];
	}
	const files: MediaLibraryFile[] = [];
	for (const entry of entries) {
		const relative = path.join(prefix, entry.name);
		if (entry.isDirectory()) {
			files.push(...(await localMediaFiles(root, relative)));
			continue;
		}
		const type = mediaTypeForKey(relative);
		if (!type) continue;
		const stat = await fs.stat(path.join(root, relative)).catch(() => null);
		files.push({
			key: relative.split(path.sep).join('/'),
			url: `/uploads/${relative.split(path.sep).join('/')}`,
			name: entry.name,
			size: stat?.size ?? 0,
			lastModified: stat?.mtime?.toISOString() ?? null,
			type
		});
	}
	return files;
}

export async function listMediaFiles(options: {
	type: MediaType;
	cursor?: string | null;
}): Promise<{ files: MediaLibraryFile[]; nextCursor: string | null; source: 'r2' | 'local' }> {
	const r2 = getS3Client();
	if (!r2) {
		const root = path.resolve(process.env.LOCAL_UPLOAD_DIR ?? 'static/uploads');
		const all = await localMediaFiles(root);
		return {
			files: all
				.filter((file) => file.type === options.type)
				.sort((a, b) => (b.lastModified ?? '').localeCompare(a.lastModified ?? '')),
			nextCursor: null,
			source: 'local'
		};
	}

	const result = await r2.client.send(
		new ListObjectsV2Command({
			Bucket: r2.bucket,
			MaxKeys: 1000,
			ContinuationToken: options.cursor || undefined
		})
	);
	const files: MediaLibraryFile[] = [];
	for (const object of result.Contents ?? []) {
		if (!object.Key) continue;
		const type = mediaTypeForKey(object.Key);
		if (type !== options.type) continue;
		files.push({
			key: object.Key,
			url: await publicMediaUrl(r2.publicUrl, object.Key),
			name: decodeURIComponent(object.Key.split('/').pop() ?? object.Key),
			size: object.Size ?? 0,
			lastModified: object.LastModified?.toISOString() ?? null,
			type
		});
	}
	files.sort((a, b) => (b.lastModified ?? '').localeCompare(a.lastModified ?? ''));
	return {
		files,
		nextCursor: result.IsTruncated ? (result.NextContinuationToken ?? null) : null,
		source: 'r2'
	};
}

export type UserUploadPrefix = 'avatars/' | 'broadcasts/';

export interface ListedStorageObject {
	key: string;
	size: number;
	lastModifiedMs: number | null;
}

export function isUserUploadKey(key: string): boolean {
	return key.startsWith('avatars/') || key.startsWith('broadcasts/');
}

function parseSafeSegments(rawPath: string, decode: boolean): string | null {
	const cleaned = rawPath.split(/[?#]/)[0] ?? '';
	if (!cleaned || cleaned.includes('\\') || cleaned.includes('\0')) return null;
	const parts = cleaned.split('/');
	const segments: string[] = [];
	for (const part of parts) {
		let segment = part;
		if (decode) {
			try {
				segment = decodeURIComponent(part);
			} catch {
				return null;
			}
		}
		if (
			segment === '' ||
			segment === '.' ||
			segment === '..' ||
			segment.includes('\0') ||
			segment.includes('\\')
		) {
			return null;
		}
		segments.push(segment);
	}
	return segments.length > 0 ? segments.join('/') : null;
}

/**
 * Extracts a safe relative storage key from a stored `/api/media/...`, `/uploads/...`,
 * allowed CDN URL, or bare relative key. Rejects unknown origins and path traversal.
 */
export function extractStorageKey(
	keyOrUrl: string,
	allowedOrigins?: ReadonlySet<string>
): string | null {
	const trimmed = keyOrUrl.trim();
	if (!trimmed || trimmed.includes('\0')) return null;

	if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
		if (!allowedOrigins || allowedOrigins.size === 0) return null;
		let parsed: URL;
		try {
			parsed = new URL(trimmed);
		} catch {
			return null;
		}
		if (!allowedOrigins.has(parsed.origin)) return null;
		return parseSafeSegments(parsed.pathname.replace(/^\/+/, ''), true);
	}

	if (trimmed.startsWith('/uploads/')) {
		return parseSafeSegments(trimmed.slice('/uploads/'.length), true);
	}

	if (trimmed.startsWith('/api/media/')) {
		return parseSafeSegments(trimmed.slice('/api/media/'.length), true);
	}

	if (trimmed.startsWith('/') || trimmed.includes('\\') || trimmed.includes('://')) {
		return null;
	}

	return parseSafeSegments(trimmed, false);
}

async function loadAllowedMediaOrigins(r2PublicUrl?: string | null): Promise<Set<string>> {
	const allowedOrigins = new Set<string>();
	if (r2PublicUrl) {
		try {
			allowedOrigins.add(new URL(r2PublicUrl).origin);
		} catch {
			// ignore invalid publicUrl
		}
	}
	const [media, mirrors] = await Promise.all([
		loadMediaSettings().catch(() => null),
		loadMirrors().catch(() => [])
	]);
	if (media?.mediaDirectBaseUrl) {
		try {
			allowedOrigins.add(new URL(media.mediaDirectBaseUrl).origin);
		} catch {
			// ignore invalid mediaDirectBaseUrl
		}
	}
	for (const mirror of mirrors) {
		const host = mirror.host?.trim();
		if (!host) continue;
		try {
			allowedOrigins.add(new URL(`https://${host}`).origin);
		} catch {
			// ignore invalid mirror host
		}
	}
	return allowedOrigins;
}

export async function getAllowedMediaOrigins(): Promise<Set<string>> {
	const r2 = getS3Client();
	return loadAllowedMediaOrigins(r2?.publicUrl ?? null);
}

export async function resolveManagedStorageKey(keyOrUrl: string): Promise<string | null> {
	const r2 = getS3Client();
	const allowedOrigins = await loadAllowedMediaOrigins(r2?.publicUrl ?? null);
	return extractStorageKey(keyOrUrl, allowedOrigins);
}

async function listLocalPrefixObjects(
	rootDir: string,
	prefix: string
): Promise<ListedStorageObject[]> {
	const cleanPrefix = prefix.replace(/\/$/, '');
	const startDir = cleanPrefix ? path.resolve(rootDir, cleanPrefix) : path.resolve(rootDir);
	const rootResolved = path.resolve(rootDir);
	if (cleanPrefix && !startDir.startsWith(rootResolved + path.sep)) return [];

	const results: ListedStorageObject[] = [];
	const walk = async (dir: string, relDir: string): Promise<void> => {
		let entries: import('node:fs').Dirent[];
		try {
			entries = await fs.readdir(dir, { withFileTypes: true });
		} catch {
			return;
		}
		for (const entry of entries) {
			const nextRel = relDir ? `${relDir}/${entry.name}` : entry.name;
			const fullPath = path.join(dir, entry.name);
			if (entry.isDirectory()) {
				await walk(fullPath, nextRel);
			} else if (entry.isFile()) {
				const stat = await fs.stat(fullPath).catch(() => null);
				if (!stat) continue;
				results.push({
					key: prefix ? `${prefix}${nextRel}` : nextRel,
					size: stat.size,
					lastModifiedMs: stat.mtimeMs
				});
			}
		}
	};
	await walk(startDir, '');
	return results;
}

export async function listObjectsByPrefix(
	prefix: UserUploadPrefix | '' = '',
	maxPages = 20
): Promise<{
	objects: ListedStorageObject[];
	truncated: boolean;
	source: 'r2' | 'local' | 'none';
}> {
	const r2 = getS3Client();
	if (!r2) {
		if (isProduction()) {
			return { objects: [], truncated: false, source: 'none' };
		}
		const uploadRoot = process.env.LOCAL_UPLOAD_DIR ?? 'static/uploads';
		const objects = await listLocalPrefixObjects(uploadRoot, prefix);
		return { objects, truncated: false, source: 'local' };
	}

	const objects: ListedStorageObject[] = [];
	let continuationToken: string | undefined;
	let truncated = false;

	for (let page = 0; page < maxPages; page += 1) {
		const result = await r2.client.send(
			new ListObjectsV2Command({
				Bucket: r2.bucket,
				...(prefix ? { Prefix: prefix } : {}),
				MaxKeys: 1000,
				ContinuationToken: continuationToken
			})
		);
		for (const object of result.Contents ?? []) {
			if (!object.Key) continue;
			if (prefix && !object.Key.startsWith(prefix)) continue;
			objects.push({
				key: object.Key,
				size: object.Size ?? 0,
				lastModifiedMs: object.LastModified ? object.LastModified.getTime() : null
			});
		}
		if (result.IsTruncated && result.NextContinuationToken) {
			continuationToken = result.NextContinuationToken;
			if (page + 1 >= maxPages) truncated = true;
		} else {
			truncated = Boolean(result.IsTruncated);
			break;
		}
	}

	return { objects, truncated, source: 'r2' };
}

/**
 * Deletes an object by key or public URL from R2 or fallback local static files.
 */
export async function deleteFromStorage(keyOrUrl: string): Promise<boolean> {
	const r2 = getS3Client();
	const trimmed = keyOrUrl.trim();
	if (!trimmed) return false;
	if ((trimmed.startsWith('http://') || trimmed.startsWith('https://')) && !r2) {
		return false;
	}

	const allowedOrigins = r2 ? await loadAllowedMediaOrigins(r2.publicUrl) : undefined;
	const key = extractStorageKey(trimmed, allowedOrigins);
	if (!key) return false;

	if (r2) {
		if (!isR2DeleteAllowed()) {
			log.info(`Skipping R2 delete for ${key}: R2_ALLOW_DELETE is disabled`);
			return false;
		}
		try {
			await r2.client.send(
				new DeleteObjectCommand({
					Bucket: r2.bucket,
					Key: key
				})
			);
			return true;
		} catch (e) {
			log.error(`Failed to delete from R2: ${e instanceof Error ? e.message : String(e)}`);
			return false;
		}
	}

	if (isProduction()) {
		log.error('R2 is not configured; refusing local deletion in production');
		return false;
	}

	// Local file fallback
	try {
		const uploadRoot = process.env.LOCAL_UPLOAD_DIR ?? 'static/uploads';
		const localFilePath = resolveLocalUploadPath(uploadRoot, key);
		if (!localFilePath) return false;
		await fs.unlink(localFilePath);
		return true;
	} catch {
		return false;
	}
}
