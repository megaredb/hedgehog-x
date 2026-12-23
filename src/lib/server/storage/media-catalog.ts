import { and, desc, eq, ilike, inArray, isNotNull, notInArray, or, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/auth.schema';
import {
	books,
	broadcastGifPacks,
	broadcastGifs,
	broadcastMessages,
	broadcasts,
	broadcastStickerPacks,
	broadcastStickers,
	chapterAudioVersions,
	chapters,
	illustrations,
	mediaAssets,
	notifications,
	sitePages,
	siteSettings,
	telegramDeliveries,
	translators,
	volumes
} from '$lib/server/db/schema';
import { createLogger } from '$lib/logger';
import {
	computeContentHash,
	deleteFromStorage,
	extractStorageKey,
	folderFromKey,
	getAllowedMediaOrigins,
	getMediaUrl,
	getS3Client,
	isR2DeleteAllowed,
	listObjectsByPrefix,
	mediaTypeForKey,
	sanitizeMediaFolder,
	uploadAudio,
	uploadDocument,
	uploadImage,
	uploadStickerWebp,
	uploadVideo,
	type MediaLibraryFile,
	type MediaType
} from './r2';
import { collectReferencedStorageKeys, extractStringValues } from './r2-orphans';
import { appendChatMediaAssetUsages } from './chat-media-references';

const log = createLogger('MediaCatalog');

export interface MediaAssetUsage {
	kind: string;
	id: string;
	label: string;
}

export interface MediaCatalogQuery {
	type?: MediaType | 'all';
	folder?: string | null;
	q?: string | null;
	bookId?: string | null;
	volumeId?: string | null;
	unusedOnly?: boolean;
	page?: number;
	limit?: number;
}

export interface MediaCatalogResult {
	files: MediaLibraryFile[];
	total: number;
	page: number;
	limit: number;
	hasMore: boolean;
	needsSync: boolean;
	folders: string[];
	source: 'r2' | 'local';
}

function escapeSqlLike(value: string): string {
	return value.replace(/[\\%_]/g, (ch) => '\\' + ch);
}

export function normalizeTags(raw: unknown): string[] {
	if (Array.isArray(raw)) {
		return [
			...new Set(
				raw
					.map((item) => (typeof item === 'string' ? item.trim().slice(0, 40) : ''))
					.filter(Boolean)
			)
		].slice(0, 20);
	}
	if (typeof raw === 'string') {
		return normalizeTags(raw.split(','));
	}
	return [];
}

function rowToMediaLibraryFile(
	row: typeof mediaAssets.$inferSelect,
	usedIn?: MediaAssetUsage[]
): MediaLibraryFile {
	return {
		id: row.id,
		key: row.key,
		url: row.url,
		name: row.originalName,
		size: row.sizeBytes,
		lastModified: row.updatedAt?.toISOString() ?? row.createdAt?.toISOString() ?? null,
		type: row.type as MediaType,
		folder: row.folder,
		mimeType: row.mimeType,
		width: row.width,
		height: row.height,
		blurhash: row.blurhash,
		themeColor: row.themeColor,
		durationSeconds: row.durationSeconds,
		alt: row.alt,
		tags: Array.isArray(row.tags) ? row.tags : [],
		bookId: row.bookId,
		volumeId: row.volumeId,
		...(usedIn ? { usedIn } : {})
	};
}

export async function findMediaAssetByHash(
	contentHash: string,
	type: MediaType
): Promise<typeof mediaAssets.$inferSelect | null> {
	if (!contentHash) return null;
	const [existing] = await db
		.select()
		.from(mediaAssets)
		.where(and(eq(mediaAssets.contentHash, contentHash), eq(mediaAssets.type, type)))
		.orderBy(desc(mediaAssets.createdAt))
		.limit(1);
	return existing ?? null;
}

export async function lookupMediaAssetByUrl(
	url: string | null | undefined
): Promise<typeof mediaAssets.$inferSelect | null> {
	const raw = typeof url === 'string' ? url.trim() : '';
	if (!raw) return null;
	const allowedOrigins = await getAllowedMediaOrigins().catch(() => new Set<string>());
	const key = extractStorageKey(raw, allowedOrigins);
	if (!key) return null;
	const [row] = await db.select().from(mediaAssets).where(eq(mediaAssets.key, key)).limit(1);
	return row ?? null;
}

export async function registerMediaAsset(input: {
	key: string;
	url: string;
	type: MediaType;
	folder?: string | null;
	originalName: string;
	mimeType?: string | null;
	sizeBytes: number;
	width?: number | null;
	height?: number | null;
	blurhash?: string | null;
	themeColor?: string | null;
	durationSeconds?: number | null;
	contentHash?: string | null;
	alt?: string | null;
	tags?: string[];
	bookId?: string | null;
	volumeId?: string | null;
	uploadedBy?: string | null;
}): Promise<MediaLibraryFile> {
	const folder = input.folder?.trim() || folderFromKey(input.key);
	const values: typeof mediaAssets.$inferInsert = {
		key: input.key,
		url: input.url,
		type: input.type,
		folder,
		originalName: input.originalName.slice(0, 255) || input.key.split('/').pop() || input.key,
		mimeType: input.mimeType ?? null,
		sizeBytes: Math.max(0, Math.trunc(input.sizeBytes)),
		width: input.width ?? null,
		height: input.height ?? null,
		blurhash: input.blurhash ?? null,
		themeColor: input.themeColor ?? null,
		durationSeconds: input.durationSeconds ?? null,
		contentHash: input.contentHash ?? null,
		alt: input.alt ?? null,
		tags: normalizeTags(input.tags ?? []),
		bookId: input.bookId ?? null,
		volumeId: input.volumeId ?? null,
		uploadedBy: input.uploadedBy ?? null
	};

	const [row] = await db
		.insert(mediaAssets)
		.values(values)
		.onConflictDoUpdate({
			target: mediaAssets.key,
			set: {
				url: values.url,
				mimeType: values.mimeType,
				sizeBytes: values.sizeBytes,
				...(values.width != null ? { width: values.width } : {}),
				...(values.height != null ? { height: values.height } : {}),
				...(values.blurhash ? { blurhash: values.blurhash } : {}),
				...(values.themeColor ? { themeColor: values.themeColor } : {}),
				...(values.contentHash ? { contentHash: values.contentHash } : {}),
				updatedAt: new Date()
			}
		})
		.returning();

	return rowToMediaLibraryFile(row);
}

export async function uploadAndCatalogFile(params: {
	buffer: Buffer;
	type: MediaType;
	originalName: string;
	contentType?: string;
	folder?: string | null;
	filenamePrefix?: string;
	maxBytes?: number;
	bookId?: string | null;
	volumeId?: string | null;
	alt?: string | null;
	tags?: string[];
	uploadedBy?: string | null;
	preserveImage?: boolean;
	imageWidth?: number | null;
	imageHeight?: number | null;
}): Promise<MediaLibraryFile> {
	const contentHash = computeContentHash(params.buffer);
	const existing = await findMediaAssetByHash(contentHash, params.type).catch(() => null);
	if (existing) {
		const needsBookOrVolume =
			(!existing.bookId && params.bookId) || (!existing.volumeId && params.volumeId);
		if (needsBookOrVolume) {
			await db
				.update(mediaAssets)
				.set({
					...(!existing.bookId && params.bookId ? { bookId: params.bookId } : {}),
					...(!existing.volumeId && params.volumeId ? { volumeId: params.volumeId } : {})
				})
				.where(eq(mediaAssets.id, existing.id))
				.catch(() => {});
		}
		return {
			...rowToMediaLibraryFile(existing),
			deduplicated: true
		};
	}

	const defaultFolder =
		params.type === 'image'
			? 'library'
			: params.type === 'audio'
				? 'audio'
				: params.type === 'video'
					? 'video'
					: 'documents';
	const folder = sanitizeMediaFolder(params.folder, defaultFolder);

	if (params.type === 'image') {
		const uploaded = params.preserveImage
			? await uploadStickerWebp(params.buffer, {
					folder,
					filenamePrefix: params.filenamePrefix,
					maxBytes: params.maxBytes,
					width: params.imageWidth,
					height: params.imageHeight
				})
			: await uploadImage(params.buffer, {
					folder,
					filenamePrefix: params.filenamePrefix,
					maxBytes: params.maxBytes
				});
		return registerMediaAsset({
			key: uploaded.key,
			url: uploaded.url,
			type: 'image',
			folder,
			originalName: params.originalName,
			mimeType: uploaded.mimeType,
			sizeBytes: uploaded.sizeBytes,
			width: uploaded.width,
			height: uploaded.height,
			blurhash: uploaded.blurhash,
			themeColor: uploaded.themeColor,
			contentHash: uploaded.contentHash,
			alt: params.alt,
			tags: params.tags,
			bookId: params.bookId,
			volumeId: params.volumeId,
			uploadedBy: params.uploadedBy
		});
	}

	if (params.type === 'audio') {
		const uploaded = await uploadAudio(params.buffer, {
			folder,
			originalFilename: params.originalName,
			contentType: params.contentType,
			maxBytes: params.maxBytes
		});
		return registerMediaAsset({
			key: uploaded.key,
			url: uploaded.url,
			type: 'audio',
			folder,
			originalName: params.originalName,
			mimeType: uploaded.mimeType,
			sizeBytes: uploaded.sizeBytes,
			contentHash: uploaded.contentHash,
			alt: params.alt,
			tags: params.tags,
			bookId: params.bookId,
			volumeId: params.volumeId,
			uploadedBy: params.uploadedBy
		});
	}

	if (params.type === 'video') {
		const uploaded = await uploadVideo(params.buffer, {
			folder,
			originalFilename: params.originalName,
			contentType: params.contentType,
			maxBytes: params.maxBytes
		});
		return registerMediaAsset({
			key: uploaded.key,
			url: uploaded.url,
			type: 'video',
			folder,
			originalName: params.originalName,
			mimeType: uploaded.mimeType,
			sizeBytes: uploaded.sizeBytes,
			contentHash: uploaded.contentHash,
			alt: params.alt,
			tags: params.tags,
			bookId: params.bookId,
			volumeId: params.volumeId,
			uploadedBy: params.uploadedBy
		});
	}

	const uploaded = await uploadDocument(params.buffer, {
		folder,
		originalFilename: params.originalName,
		contentType: params.contentType,
		maxBytes: params.maxBytes
	});
	return registerMediaAsset({
		key: uploaded.key,
		url: uploaded.url,
		type: 'document',
		folder,
		originalName: params.originalName,
		mimeType: uploaded.mimeType,
		sizeBytes: uploaded.sizeBytes,
		contentHash: uploaded.contentHash,
		alt: params.alt,
		tags: params.tags,
		bookId: params.bookId,
		volumeId: params.volumeId,
		uploadedBy: params.uploadedBy
	});
}

async function resolveUsagesForKeys(
	keys: readonly string[]
): Promise<Map<string, MediaAssetUsage[]>> {
	const result = new Map<string, MediaAssetUsage[]>();
	if (keys.length === 0) return result;
	const targetSet = new Set(keys);
	const allowedOrigins = await getAllowedMediaOrigins().catch(() => new Set<string>());

	const addUsage = (rawUrl: string | null | undefined, usage: MediaAssetUsage) => {
		const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
		if (!trimmed) return;
		const key = extractStorageKey(trimmed, allowedOrigins);
		if (!key || !targetSet.has(key)) return;
		const existing = result.get(key) ?? [];
		existing.push(usage);
		result.set(key, existing);
	};

	const [
		bookRows,
		volumeRows,
		chapterRows,
		versionRows,
		illustrationRows,
		broadcastRows,
		userRows,
		sitePageRows,
		siteSettingRows,
		stickerRows,
		gifRows,
		notificationRows,
		messageRows,
		deliveryRows,
		translatorRows
	] = await Promise.all([
		db
			.select({
				id: books.id,
				title: books.title,
				coverUrl: books.coverUrl,
				homeImageUrl: books.homeImageUrl,
				homeVideoUrl: books.homeVideoUrl
			})
			.from(books),
		db.select({ id: volumes.id, title: volumes.title, coverUrl: volumes.coverUrl }).from(volumes),
		db
			.select({ id: chapters.id, title: chapters.title, audioUrl: chapters.audioUrl })
			.from(chapters),
		db
			.select({
				id: chapterAudioVersions.id,
				title: chapterAudioVersions.title,
				audioUrl: chapterAudioVersions.audioUrl
			})
			.from(chapterAudioVersions),
		db
			.select({
				id: illustrations.id,
				caption: illustrations.caption,
				imageUrl: illustrations.imageUrl
			})
			.from(illustrations),
		db
			.select({ id: broadcasts.id, title: broadcasts.title, coverUrl: broadcasts.coverUrl })
			.from(broadcasts),
		db
			.select({
				id: user.id,
				name: user.name,
				customAvatar: user.customAvatar,
				image: user.image,
				telegramAvatar: user.telegramAvatar,
				discordAvatar: user.discordAvatar
			})
			.from(user),
		db.select({ key: sitePages.key, data: sitePages.data }).from(sitePages).limit(50),
		db.select({ key: siteSettings.key, value: siteSettings.value }).from(siteSettings).limit(100),
		db
			.select({
				id: broadcastStickers.id,
				mediaUrl: broadcastStickers.mediaUrl,
				emoji: broadcastStickers.emoji,
				packTitle: broadcastStickerPacks.title
			})
			.from(broadcastStickers)
			.leftJoin(broadcastStickerPacks, eq(broadcastStickerPacks.id, broadcastStickers.packId)),
		db
			.select({
				id: broadcastGifs.id,
				mediaUrl: broadcastGifs.mediaUrl,
				title: broadcastGifs.title
			})
			.from(broadcastGifs)
			.leftJoin(broadcastGifPacks, eq(broadcastGifPacks.id, broadcastGifs.packId)),
		db
			.select({ id: notifications.id, imageUrl: notifications.imageUrl })
			.from(notifications)
			.where(isNotNull(notifications.imageUrl)),
		db
			.select({ id: broadcastMessages.id, linkImage: broadcastMessages.linkImage })
			.from(broadcastMessages)
			.where(isNotNull(broadcastMessages.linkImage)),
		db
			.select({ id: telegramDeliveries.id, imageUrl: telegramDeliveries.imageUrl })
			.from(telegramDeliveries)
			.where(isNotNull(telegramDeliveries.imageUrl)),
		db
			.select({
				id: translators.id,
				name: translators.name,
				url: translators.url,
				links: translators.links
			})
			.from(translators)
	]);

	for (const row of bookRows) {
		addUsage(row.coverUrl, { kind: 'book', id: row.id, label: `Книга (обложка): ${row.title}` });
		addUsage(row.homeImageUrl, {
			kind: 'book_hero',
			id: row.id,
			label: `Книга (главная): ${row.title}`
		});
		addUsage(row.homeVideoUrl, {
			kind: 'book_video',
			id: row.id,
			label: `Книга (видео): ${row.title}`
		});
	}
	for (const row of volumeRows) {
		addUsage(row.coverUrl, { kind: 'volume', id: row.id, label: `Том: ${row.title}` });
	}
	for (const row of chapterRows) {
		addUsage(row.audioUrl, { kind: 'chapter', id: row.id, label: `Глава: ${row.title}` });
	}
	for (const row of versionRows) {
		addUsage(row.audioUrl, { kind: 'version', id: row.id, label: `Озвучка: ${row.title}` });
	}
	for (const row of illustrationRows) {
		addUsage(row.imageUrl, {
			kind: 'illustration',
			id: row.id,
			label: row.caption ? `Иллюстрация: ${row.caption}` : 'Иллюстрация'
		});
	}
	for (const row of broadcastRows) {
		addUsage(row.coverUrl, { kind: 'broadcast', id: row.id, label: `Трансляция: ${row.title}` });
	}
	for (const row of userRows) {
		for (const avatar of [row.customAvatar, row.image, row.telegramAvatar, row.discordAvatar]) {
			addUsage(avatar, { kind: 'avatar', id: row.id, label: `Аватар: ${row.name}` });
		}
	}
	for (const row of notificationRows) {
		addUsage(row.imageUrl, { kind: 'notification', id: row.id, label: 'Изображение уведомления' });
	}
	for (const row of messageRows) {
		addUsage(row.linkImage, {
			kind: 'broadcast_message',
			id: row.id,
			label: 'Изображение ссылки в чате'
		});
	}
	for (const row of deliveryRows) {
		addUsage(row.imageUrl, {
			kind: 'telegram_delivery',
			id: row.id,
			label: 'Изображение Telegram-отправки'
		});
	}
	for (const row of translatorRows) {
		addUsage(row.url, { kind: 'translator', id: row.id, label: `Переводчик: ${row.name}` });
		for (const value of extractStringValues(row.links)) {
			addUsage(value, { kind: 'translator', id: row.id, label: `Переводчик: ${row.name}` });
		}
	}
	for (const row of sitePageRows) {
		for (const val of extractStringValues(row.data)) {
			addUsage(val, { kind: 'site_page', id: row.key, label: `Страница сайта: ${row.key}` });
		}
	}
	for (const row of siteSettingRows) {
		for (const val of extractStringValues(row.value)) {
			addUsage(val, { kind: 'site_setting', id: row.key, label: `Настройки: ${row.key}` });
		}
	}
	appendChatMediaAssetUsages(result, targetSet, allowedOrigins, stickerRows, gifRows);

	return result;
}

export async function syncR2ToMediaAssets(): Promise<{
	added: number;
	removed: number;
	total: number;
	truncated: boolean;
	source: 'r2' | 'local' | 'none';
}> {
	const scan = await listObjectsByPrefix('', 25);
	if (scan.source === 'none') {
		return { added: 0, removed: 0, total: 0, truncated: false, source: 'none' };
	}

	const storageKeys = new Set<string>();
	const toInsert: Array<typeof mediaAssets.$inferInsert> = [];

	for (const obj of scan.objects) {
		const type = mediaTypeForKey(obj.key);
		if (!type) continue;
		storageKeys.add(obj.key);
		const url = await getMediaUrl(obj.key);
		const name = decodeURIComponent(obj.key.split('/').pop() ?? obj.key);
		toInsert.push({
			key: obj.key,
			url,
			type,
			folder: folderFromKey(obj.key),
			originalName: name.slice(0, 255),
			sizeBytes: Math.max(0, Math.trunc(obj.size)),
			createdAt: obj.lastModifiedMs ? new Date(obj.lastModifiedMs) : new Date(),
			updatedAt: obj.lastModifiedMs ? new Date(obj.lastModifiedMs) : new Date()
		});
	}

	let added = 0;
	for (let i = 0; i < toInsert.length; i += 100) {
		const chunk = toInsert.slice(i, i + 100);
		const inserted = await db
			.insert(mediaAssets)
			.values(chunk)
			.onConflictDoNothing({ target: mediaAssets.key })
			.returning({ id: mediaAssets.id });
		added += inserted.length;
	}

	let removed = 0;
	if (!scan.truncated) {
		const dbRows = await db.select({ id: mediaAssets.id, key: mediaAssets.key }).from(mediaAssets);
		const staleIds = dbRows.filter((row) => !storageKeys.has(row.key)).map((row) => row.id);
		for (let i = 0; i < staleIds.length; i += 100) {
			const chunk = staleIds.slice(i, i + 100);
			const deleted = await db
				.delete(mediaAssets)
				.where(inArray(mediaAssets.id, chunk))
				.returning({ id: mediaAssets.id });
			removed += deleted.length;
		}
	}

	const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(mediaAssets);

	log.info(
		`Synced media_assets from ${scan.source}: added=${added}, removed=${removed}, total=${count}`
	);
	return {
		added,
		removed,
		total: Number(count ?? 0),
		truncated: scan.truncated,
		source: scan.source
	};
}

export async function queryMediaAssets(query: MediaCatalogQuery): Promise<MediaCatalogResult> {
	const page = Math.max(1, Math.trunc(query.page ?? 1));
	const limit = Math.max(1, Math.min(80, Math.trunc(query.limit ?? 36)));
	const offset = (page - 1) * limit;

	const [{ count: totalInCatalog }] = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(mediaAssets);
	const needsSync = Number(totalInCatalog ?? 0) === 0;

	let unusedExcludedKeys: string[] | null = null;
	if (query.unusedOnly) {
		const { referencedKeys } = await collectReferencedStorageKeys();
		unusedExcludedKeys = [...referencedKeys];
	}

	const conditions = [];
	if (query.type && query.type !== 'all') {
		conditions.push(eq(mediaAssets.type, query.type));
	}
	if (query.folder?.trim()) {
		conditions.push(eq(mediaAssets.folder, query.folder.trim()));
	}
	if (query.bookId?.trim()) {
		conditions.push(eq(mediaAssets.bookId, query.bookId.trim()));
	}
	if (query.volumeId?.trim()) {
		conditions.push(eq(mediaAssets.volumeId, query.volumeId.trim()));
	}
	if (query.q?.trim()) {
		const needle = `%${escapeSqlLike(query.q.trim())}%`;
		conditions.push(
			or(
				ilike(mediaAssets.originalName, needle),
				ilike(mediaAssets.alt, needle),
				ilike(mediaAssets.key, needle),
				sql`${mediaAssets.tags}::text ILIKE ${needle}`
			)
		);
	}
	if (unusedExcludedKeys && unusedExcludedKeys.length > 0) {
		conditions.push(notInArray(mediaAssets.key, unusedExcludedKeys));
	}

	const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

	const [rows, totalRow, folderRows] = await Promise.all([
		db
			.select()
			.from(mediaAssets)
			.where(whereClause)
			.orderBy(desc(mediaAssets.createdAt))
			.limit(limit + 1)
			.offset(offset),
		db
			.select({ count: sql<number>`count(*)::int` })
			.from(mediaAssets)
			.where(whereClause),
		db.selectDistinct({ folder: mediaAssets.folder }).from(mediaAssets).orderBy(mediaAssets.folder)
	]);

	const hasMore = rows.length > limit;
	const slice = hasMore ? rows.slice(0, limit) : rows;
	const usagesMap = await resolveUsagesForKeys(slice.map((row) => row.key)).catch(
		() => new Map<string, MediaAssetUsage[]>()
	);

	return {
		files: slice.map((row) => rowToMediaLibraryFile(row, usagesMap.get(row.key) ?? [])),
		total: Number(totalRow[0]?.count ?? 0),
		page,
		limit,
		hasMore,
		needsSync,
		folders: folderRows.map((row) => row.folder).filter(Boolean),
		source: getS3Client() ? 'r2' : 'local'
	};
}

export async function updateMediaAsset(
	id: string,
	patch: {
		originalName?: string;
		alt?: string | null;
		tags?: string[];
		bookId?: string | null;
		volumeId?: string | null;
	}
): Promise<MediaLibraryFile | null> {
	const [row] = await db
		.update(mediaAssets)
		.set({
			...(patch.originalName !== undefined
				? { originalName: patch.originalName.trim().slice(0, 255) || 'file' }
				: {}),
			...(patch.alt !== undefined ? { alt: patch.alt?.trim().slice(0, 500) || null } : {}),
			...(patch.tags !== undefined ? { tags: normalizeTags(patch.tags) } : {}),
			...(patch.bookId !== undefined ? { bookId: patch.bookId?.trim() || null } : {}),
			...(patch.volumeId !== undefined ? { volumeId: patch.volumeId?.trim() || null } : {}),
			updatedAt: new Date()
		})
		.where(eq(mediaAssets.id, id))
		.returning();
	if (!row) return null;
	const usagesMap = await resolveUsagesForKeys([row.key]).catch(
		() => new Map<string, MediaAssetUsage[]>()
	);
	return rowToMediaLibraryFile(row, usagesMap.get(row.key) ?? []);
}

export async function deleteMediaAssetById(
	id: string
): Promise<
	| { status: 'not_found' }
	| { status: 'in_use'; usages: MediaAssetUsage[] }
	| { status: 'delete_disabled' }
	| { status: 'failed' }
	| { status: 'deleted'; key: string }
> {
	const [row] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1);
	if (!row) return { status: 'not_found' };

	const usagesMap = await resolveUsagesForKeys([row.key]);
	const usages = usagesMap.get(row.key) ?? [];
	if (usages.length > 0) {
		return { status: 'in_use', usages };
	}

	if (getS3Client() && !isR2DeleteAllowed()) {
		return { status: 'delete_disabled' };
	}

	const ok = await deleteFromStorage(row.key);
	if (!ok) {
		return { status: 'failed' };
	}

	await db.delete(mediaAssets).where(eq(mediaAssets.id, id));
	return { status: 'deleted', key: row.key };
}

export interface AssetMetaFields {
	blurhash?: string | null;
	width?: number | null;
	height?: number | null;
	themeColor?: string | null;
}

export async function backfillAssetMetadataForUrl(
	url: string | null | undefined,
	current: AssetMetaFields = {}
): Promise<AssetMetaFields> {
	if (!url) return current;
	if (current.blurhash && current.width && current.height && current.themeColor) return current;
	const asset = await lookupMediaAssetByUrl(url).catch(() => null);
	if (!asset) return current;
	return {
		...current,
		blurhash: current.blurhash ?? asset.blurhash ?? null,
		width: current.width ?? asset.width ?? null,
		height: current.height ?? asset.height ?? null,
		themeColor: current.themeColor ?? asset.themeColor ?? null
	};
}
