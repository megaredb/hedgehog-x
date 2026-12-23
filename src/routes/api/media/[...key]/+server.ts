import { error, redirect, type RequestHandler } from '@sveltejs/kit';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import sharp from 'sharp';
import { getMediaObject, getPresignedMediaUrl } from '$lib/server/storage/r2';
import { isPublicMediaKey } from '$lib/server/storage/media-access';
import { directMediaUrl, loadMediaSettings } from '$lib/server/site-settings';
import { recordAppError } from '$lib/server/error-logs';
import { auth } from '$lib/server/auth';
import { isAdminRole } from '$lib/server/admin';

const CACHE_DIR = process.env.MEDIA_CACHE_DIR ?? '/tmp/hedgehog-media';
const MAX_CACHE_FILE_BYTES = 10 * 1024 * 1024;
const MAX_CACHE_TOTAL_BYTES = Number(process.env.MEDIA_CACHE_MAX_BYTES ?? 100 * 1024 * 1024);

const MAX_MEDIA_KEY_LENGTH = 2048;
const VARIANT_WIDTHS = new Set([320, 480, 640, 960, 1440, 1920]);
const VARIANT_FORMATS = new Set(['avif', 'webp']);
const VARIANT_QUALITY = { avif: 55, webp: 78 } as const;

const ALLOWED_IMAGE_MIME = new Set([
	'image/webp',
	'image/png',
	'image/jpeg',
	'image/gif',
	'image/avif'
]);

const EXT_TO_MIME: Record<string, string> = {
	webp: 'image/webp',
	png: 'image/png',
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	gif: 'image/gif',
	avif: 'image/avif',
	mp3: 'audio/mpeg',
	m4a: 'audio/mp4',
	ogg: 'audio/ogg',
	opus: 'audio/opus',
	wav: 'audio/wav',
	aac: 'audio/aac',
	mp4: 'video/mp4',
	webm: 'video/webm',
	mov: 'video/quicktime',
	m4v: 'video/x-m4v'
};

function hasControlChars(value: string): boolean {
	for (let i = 0; i < value.length; i += 1) {
		const code = value.charCodeAt(i);
		if (code < 0x20 || code === 0x7f) return true;
	}
	return false;
}

function isAllowedMediaKey(key: string): boolean {
	if (
		!key ||
		key.length > MAX_MEDIA_KEY_LENGTH ||
		key.startsWith('/') ||
		key.includes('\\') ||
		key.includes('://') ||
		hasControlChars(key)
	)
		return false;
	const segments = key.split('/');
	if (segments.some((seg) => seg === '' || seg === '.' || seg === '..')) return false;
	return true;
}

const DIRECT_PROBE_TTL_MS = 5 * 60_000;
const DIRECT_PROBE_TIMEOUT_MS = 1500;
const directProbeCache = new Map<string, { available: boolean; expiresAt: number }>();

/**
 * Direct mode redirects to the public CDN. Some dev uploads only exist in the
 * R2 bucket (the CDN can point at a different bucket), so probe the object
 * first and fall back to a short-lived signed R2 URL instead of a hard 404.
 */
async function isDirectMediaAvailable(url: string): Promise<boolean> {
	const cached = directProbeCache.get(url);
	if (cached && cached.expiresAt > Date.now()) return cached.available;
	let available: boolean;
	try {
		const response = await fetch(url, {
			method: 'HEAD',
			redirect: 'manual',
			cache: 'no-store',
			signal: AbortSignal.timeout(DIRECT_PROBE_TIMEOUT_MS)
		});
		available =
			response.ok || response.status === 304 || (response.status >= 300 && response.status < 400);
	} catch {
		available = false;
	}
	if (directProbeCache.size > 4096) directProbeCache.clear();
	directProbeCache.set(url, { available, expiresAt: Date.now() + DIRECT_PROBE_TTL_MS });
	return available;
}

function isAllowedMime(rawMime: string): boolean {
	const mime = rawMime.split(';')[0]?.trim().toLowerCase() ?? '';
	if (ALLOWED_IMAGE_MIME.has(mime)) return true;
	if (/^audio\/[a-z0-9.+-]+$/i.test(mime)) return true;
	if (/^video\/[a-z0-9.+-]+$/i.test(mime)) return true;
	return false;
}

function resolveMediaContentType(
	key: string,
	upstreamType?: string
): { contentType: string; attachment: boolean } {
	if (upstreamType) {
		const normalized = upstreamType.split(';')[0]?.trim().toLowerCase() ?? '';
		if (isAllowedMime(normalized)) {
			return { contentType: normalized, attachment: false };
		}
	}
	const ext = key.split('.').pop()?.toLowerCase() ?? '';
	const fromExt = EXT_TO_MIME[ext];
	if (fromExt && isAllowedMime(fromExt)) {
		if (ext === 'mp4' && key.startsWith('audio/')) {
			return { contentType: 'audio/mp4', attachment: false };
		}
		return { contentType: fromExt, attachment: false };
	}
	return { contentType: 'application/octet-stream', attachment: true };
}

function buildMediaHeaders(key: string, upstreamType?: string): Headers {
	const { contentType, attachment } = resolveMediaContentType(key, upstreamType);
	const headers = new Headers({
		'Content-Type': contentType,
		'Accept-Ranges': 'bytes',
		'Cache-Control': 'public, max-age=31536000, immutable',
		'Content-Security-Policy': "default-src 'none'; sandbox",
		'X-Content-Type-Options': 'nosniff'
	});
	if (attachment) {
		headers.set('Content-Disposition', 'attachment');
	}
	return headers;
}

interface ParsedRange {
	start: number;
	end: number;
}

function parseByteRangeSyntax(range: string): { start: number | null; end: number | null } | null {
	const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
	if (!match) return null;
	const [, rawStart, rawEnd] = match;
	if (!rawStart && !rawEnd) return null;
	const start = rawStart ? Number(rawStart) : null;
	const end = rawEnd ? Number(rawEnd) : null;
	if (start !== null && (!Number.isSafeInteger(start) || start < 0)) return null;
	if (end !== null && (!Number.isSafeInteger(end) || end < 0)) return null;
	if (start === null && (end === null || end === 0)) return null;
	if (start !== null && end !== null && start > end) return null;
	return { start, end };
}

function resolveByteRange(range: string, size: number): ParsedRange | null {
	if (size <= 0) return null;
	const parsed = parseByteRangeSyntax(range);
	if (!parsed) return null;
	if (parsed.start === null) {
		// Suffix range: bytes=-N
		const suffixLength = parsed.end!;
		const start = Math.max(0, size - suffixLength);
		return { start, end: size - 1 };
	}
	const start = parsed.start;
	if (start >= size) return null;
	const end = parsed.end !== null ? Math.min(parsed.end, size - 1) : size - 1;
	if (start > end) return null;
	return { start, end };
}

function cachePath(key: string): string | null {
	const target = path.resolve(CACHE_DIR, key);
	const root = path.resolve(CACHE_DIR) + path.sep;
	return target.startsWith(root) ? target : null;
}

async function serveLocal(
	filePath: string,
	key: string,
	range: string | null
): Promise<Response | null> {
	let stat: fs.Stats;
	try {
		stat = await fsp.stat(filePath);
	} catch {
		return null;
	}

	const headers = buildMediaHeaders(key);
	if (!range) {
		headers.set('Content-Length', String(stat.size));
		return new Response(Readable.toWeb(fs.createReadStream(filePath)) as ReadableStream, {
			headers
		});
	}

	const resolved = resolveByteRange(range, stat.size);
	if (!resolved) {
		return new Response('Range Not Satisfiable', {
			status: 416,
			headers: { 'Content-Range': `bytes */${stat.size}` }
		});
	}

	headers.set('Content-Length', String(resolved.end - resolved.start + 1));
	headers.set('Content-Range', `bytes ${resolved.start}-${resolved.end}/${stat.size}`);
	return new Response(
		Readable.toWeb(
			fs.createReadStream(filePath, { start: resolved.start, end: resolved.end })
		) as ReadableStream,
		{ status: 206, headers }
	);
}

async function collectCacheFiles(
	dir: string
): Promise<Array<{ filePath: string; size: number; mtimeMs: number }>> {
	const results: Array<{ filePath: string; size: number; mtimeMs: number }> = [];
	let entries: fs.Dirent[];
	try {
		entries = await fsp.readdir(dir, { withFileTypes: true });
	} catch {
		return results;
	}
	for (const entry of entries) {
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			results.push(...(await collectCacheFiles(fullPath)));
		} else if (entry.isFile()) {
			const stat = await fsp.stat(fullPath).catch(() => null);
			if (stat) results.push({ filePath: fullPath, size: stat.size, mtimeMs: stat.mtimeMs });
		}
	}
	return results;
}

let pruningCache = false;
let cacheIndex: Map<string, { size: number; mtimeMs: number }> | null = null;
let cacheTotal = 0;

async function ensureCacheIndex(): Promise<Map<string, { size: number; mtimeMs: number }>> {
	if (cacheIndex) return cacheIndex;
	const files = await collectCacheFiles(CACHE_DIR);
	const index = new Map<string, { size: number; mtimeMs: number }>();
	cacheTotal = 0;
	for (const file of files) {
		index.set(file.filePath, { size: file.size, mtimeMs: file.mtimeMs });
		cacheTotal += file.size;
	}
	cacheIndex = index;
	return index;
}

async function pruneCacheIfNeeded(): Promise<void> {
	if (pruningCache) return;
	pruningCache = true;
	try {
		const index = await ensureCacheIndex();
		if (cacheTotal <= MAX_CACHE_TOTAL_BYTES) return;
		const files = [...index.entries()]
			.map(([filePath, meta]) => ({ filePath, ...meta }))
			.sort((a, b) => a.mtimeMs - b.mtimeMs);
		for (const file of files) {
			if (cacheTotal <= MAX_CACHE_TOTAL_BYTES) break;
			await fsp.unlink(file.filePath).catch(() => {});
			if (index.delete(file.filePath)) cacheTotal -= file.size;
		}
	} finally {
		pruningCache = false;
	}
}

async function cacheImage(key: string, bytes: Uint8Array): Promise<void> {
	if (!/\.(?:webp|png|jpe?g)$/i.test(key)) return;
	if (bytes.byteLength > MAX_CACHE_FILE_BYTES) return;
	const target = cachePath(key);
	if (!target) return;
	const tmp = `${target}.${randomUUID()}.tmp`;
	try {
		await fsp.mkdir(path.dirname(target), { recursive: true });
		await fsp.writeFile(tmp, bytes);
		await fsp.rename(tmp, target);
		const index = await ensureCacheIndex();
		const previous = index.get(target);
		if (previous) cacheTotal -= previous.size;
		index.set(target, { size: bytes.byteLength, mtimeMs: Date.now() });
		cacheTotal += bytes.byteLength;
		void pruneCacheIfNeeded();
	} catch {
		await fsp.unlink(tmp).catch(() => {});
		// Cache is best-effort; R2 remains the source of truth.
	}
}

const VARIANT_EXT = /\.(?:webp|png|jpe?g|avif)$/i;

function variantCachePath(key: string, width: number, format: string): string {
	return path.join(CACHE_DIR, 'variants', key, String(width) + '.' + format);
}

async function writeVariant(target: string, bytes: Uint8Array): Promise<void> {
	const tmp = target + '.' + randomUUID() + '.tmp';
	await fsp.mkdir(path.dirname(target), { recursive: true });
	await fsp.writeFile(tmp, bytes);
	await fsp.rename(tmp, target);
	const index = await ensureCacheIndex();
	const previous = index.get(target);
	if (previous) cacheTotal -= previous.size;
	index.set(target, { size: bytes.byteLength, mtimeMs: Date.now() });
	cacheTotal += bytes.byteLength;
	void pruneCacheIfNeeded();
}

function refererRoute(request: Request, currentOrigin: string): string | null {
	const raw = request.headers.get('referer');
	if (!raw) return null;
	try {
		const parsed = new URL(raw);
		if (parsed.origin !== currentOrigin) return null;
		return parsed.pathname;
	} catch {
		return null;
	}
}

function recordMissingMediaFile(
	key: string,
	request: Request,
	userId: string | null | undefined,
	reason: string
): void {
	const ext = key.split('.').pop()?.toLowerCase() ?? '';
	if (!(ext in EXT_TO_MIME)) return;
	const requestUrl = new URL(request.url);
	const route = refererRoute(request, requestUrl.origin) ?? '/api/media';
	const mediaPath = `/api/media/${key}`;
	void recordAppError({
		source: 'media',
		level: 'error',
		method: 'GET',
		status: 404,
		route,
		url: mediaPath,
		message: `Файл не найден на сервере: ${mediaPath}`,
		stack: `Ключ: ${key}\nПричина: ${reason}`,
		userId: userId ?? null,
		userAgent: request.headers.get('user-agent')
	});
}

async function serveImageVariant(
	key: string,
	width: number,
	format: 'avif' | 'webp',
	request: Request,
	userId: string | null | undefined
): Promise<Response> {
	if (!VARIANT_EXT.test(key)) {
		throw error(400, 'Image variants are only supported for raster images');
	}
	if (!VARIANT_WIDTHS.has(width) || !VARIANT_FORMATS.has(format)) {
		throw error(400, 'Unsupported image variant');
	}
	const target = variantCachePath(key, width, format);
	try {
		const cached = await fsp.readFile(target);
		return new Response(cached as unknown as BodyInit, {
			headers: {
				'Content-Type': 'image/' + format,
				'Content-Length': String(cached.byteLength),
				'Cache-Control': 'public, max-age=31536000, immutable',
				'X-Content-Type-Options': 'nosniff'
			}
		});
	} catch {
		// Not cached yet.
	}

	let source: Uint8Array | null = null;
	const local = cachePath(key);
	if (local) {
		try {
			source = await fsp.readFile(local);
		} catch {
			source = null;
		}
	}
	if (!source) {
		let fetchedFromR2 = false;
		try {
			const object = await getMediaObject(key);
			if (object?.Body) {
				source = await object.Body.transformToByteArray();
				fetchedFromR2 = true;
			}
		} catch {
			// Fall back to direct CDN if R2 read misses or errors
		}
		if (!fetchedFromR2) {
			const mediaSettings = await loadMediaSettings();
			const fallbackUrl = directMediaUrl(mediaSettings, key);
			if (fallbackUrl) {
				try {
					const res = await fetch(fallbackUrl, { signal: AbortSignal.timeout(8000) });
					if (res.ok) {
						const buf = new Uint8Array(await res.arrayBuffer());
						if (buf.byteLength > 0) source = buf;
					}
				} catch {
					// Ignore CDN fallback error
				}
			}
		}
		if (!source) {
			recordMissingMediaFile(key, request, userId, 'Отсутствует в локальном кэше, R2 и CDN');
			throw error(404, 'Not found');
		}
	}
	if (source.byteLength > MAX_CACHE_FILE_BYTES) throw error(413, 'Image too large');

	try {
		const pipeline = sharp(Buffer.from(source), { failOn: 'none' })
			.rotate()
			.resize({ width, withoutEnlargement: true });
		const output =
			format === 'avif'
				? await pipeline.avif({ quality: VARIANT_QUALITY.avif, effort: 1 }).toBuffer()
				: await pipeline.webp({ quality: VARIANT_QUALITY.webp, effort: 3 }).toBuffer();
		if (!output.byteLength || output.byteLength > MAX_CACHE_FILE_BYTES) {
			throw new Error('Variant output is empty or too large');
		}
		void writeVariant(target, output).catch(() => {});
		return new Response(output as unknown as BodyInit, {
			headers: {
				'Content-Type': 'image/' + format,
				'Content-Length': String(output.byteLength),
				'Cache-Control': 'public, max-age=31536000, immutable',
				'X-Content-Type-Options': 'nosniff'
			}
		});
	} catch (e) {
		console.error('[media] Failed to build image variant', key, width, format, e);
		throw error(500, 'Image variant failed');
	}
}

/**
 * /api/media is a public proxy for content referenced by published pages:
 * covers, illustrations, audio, avatars, site content, broadcast assets.
 * Keys that are NOT publicly referenced (drafts, unpublished volumes/chapters,
 * hidden recordings, unreferenced media-library uploads, admin documents) are
 * served only to admins/authors for preview, and look like 404 to everyone else.
 * /api/media/* skips the global session lookup in hooks, so the rare
 * non-public path resolves the session lazily here.
 */
async function assertMediaAccess(key: string, request: Request): Promise<void> {
	if (await isPublicMediaKey(key)) return;
	const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
	if (!session || !isAdminRole(session.user.role)) throw error(404, 'Not found');
}

export const GET: RequestHandler = async ({ params, request, locals }) => {
	const key = params.key?.trim();
	if (!key || !isAllowedMediaKey(key)) throw error(404, 'Not found');
	await assertMediaAccess(key, request);

	const rangeHeader = request.headers.get('range');
	if (rangeHeader && !parseByteRangeSyntax(rangeHeader)) {
		return new Response('Range Not Satisfiable', {
			status: 416,
			headers: { 'Content-Range': 'bytes */*' }
		});
	}

	const url = new URL(request.url);
	const variantWidth = Number(url.searchParams.get('w'));
	const variantFormat = url.searchParams.get('f');
	if (url.searchParams.has('w') || url.searchParams.has('f')) {
		if (!VARIANT_WIDTHS.has(variantWidth) || !VARIANT_FORMATS.has(variantFormat ?? '')) {
			throw error(400, 'Unsupported image variant');
		}
		return serveImageVariant(
			key,
			variantWidth,
			variantFormat as 'avif' | 'webp',
			request,
			locals.user?.id
		);
	}

	const forceProxy = url.searchParams.get('proxy') === '1';
	const mediaSettings = await loadMediaSettings();
	// A cross-origin fetch that follows a 302 needs CORS on the CDN target;
	// the main CDN doesn't always send it. Serve an explicit fetch here instead
	// of redirecting (normal <img>/<video> requests remain direct when proxy is off).
	const corsFetch = request.headers.get('sec-fetch-mode') === 'cors';
	const directUrl = forceProxy || corsFetch ? null : directMediaUrl(mediaSettings, key);
	if (directUrl) {
		if (await isDirectMediaAvailable(directUrl)) throw redirect(302, directUrl);
		const signedUrl = await getPresignedMediaUrl(key);
		if (signedUrl) {
			return new Response(null, {
				status: 302,
				headers: { Location: signedUrl, 'Cache-Control': 'private, no-store' }
			});
		}
	}

	const target = cachePath(key);
	if (target) {
		const local = await serveLocal(target, key, rangeHeader);
		if (local) return local;
	}

	try {
		const object = await getMediaObject(key, rangeHeader ?? undefined);
		if (!object?.Body) {
			recordMissingMediaFile(
				key,
				request,
				locals.user?.id,
				'Объект не найден в R2 и локальном кэше'
			);
			throw error(404, 'Not found');
		}
		const headers = buildMediaHeaders(key, object.ContentType);
		if (object.ContentLength !== undefined) {
			headers.set('Content-Length', String(object.ContentLength));
		}
		if (object.ContentRange) headers.set('Content-Range', object.ContentRange);

		if (
			target &&
			!object.ContentRange &&
			/\.(?:webp|png|jpe?g)$/i.test(key) &&
			(object.ContentLength === undefined || object.ContentLength <= MAX_CACHE_FILE_BYTES)
		) {
			const bytes = await object.Body.transformToByteArray();
			await cacheImage(key, bytes);
			return new Response(bytes as unknown as BodyInit, { status: 200, headers });
		}

		return new Response(object.Body.transformToWebStream(), {
			status: object.ContentRange ? 206 : 200,
			headers
		});
	} catch (e) {
		if (typeof e === 'object' && e && 'status' in e) throw e;
		console.error('[media] Failed to read R2 object', key, e);
		recordMissingMediaFile(
			key,
			request,
			locals.user?.id,
			e instanceof Error ? e.message : 'Ошибка чтения объекта из R2'
		);
		throw error(404, 'Not found');
	}
};
