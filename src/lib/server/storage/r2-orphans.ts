import { and, inArray, isNotNull, like, ne, or } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db';
import {
	books,
	broadcastGifs,
	broadcasts,
	broadcastMessages,
	broadcastStickers,
	chapterAudioVersions,
	chapters,
	illustrations,
	mediaAssets,
	notifications,
	sitePages,
	telegramDeliveries,
	translators,
	siteSettings,
	volumes
} from '$lib/server/db';
import {
	deleteFromStorage,
	extractStorageKey,
	getAllowedMediaOrigins,
	isUserUploadKey,
	listObjectsByPrefix,
	type ListedStorageObject
} from '$lib/server/storage/r2';
import { appendChatMediaReferenceUrls } from '$lib/server/storage/chat-media-references';

export const ORPHAN_MIN_AGE_MS = 24 * 60 * 60 * 1000;

export type OrphanScanScope = 'user_uploads' | 'all';

export interface OrphanSelectionResult {
	orphans: ListedStorageObject[];
	totalCount: number;
	avatarCount: number;
	broadcastCount: number;
	otherCount: number;
	totalBytes: number;
}

export interface OrphanSampleItem {
	key: string;
	size: number;
	lastModified: string | null;
}

export interface OrphanScanResult extends OrphanSelectionResult {
	scope: OrphanScanScope;
	truncated: boolean;
	source: 'r2' | 'local' | 'none';
	minAgeHours: number;
	sampleKeys: OrphanSampleItem[];
}

export interface OrphanDeleteResult {
	deletedCount: number;
	failedCount: number;
	freedBytes: number;
	remainingCount: number;
}

export function selectOrphanUserUploads(
	objects: readonly ListedStorageObject[],
	referencedKeys: ReadonlySet<string>,
	nowMs = Date.now(),
	minAgeMs = ORPHAN_MIN_AGE_MS,
	scope: OrphanScanScope = 'user_uploads'
): OrphanSelectionResult {
	const seen = new Set<string>();
	const orphans: ListedStorageObject[] = [];

	for (const obj of objects) {
		if (!obj.key || seen.has(obj.key)) continue;
		seen.add(obj.key);
		if (scope === 'user_uploads' && !isUserUploadKey(obj.key)) continue;
		if (referencedKeys.has(obj.key)) continue;
		if (obj.lastModifiedMs === null) continue;
		if (nowMs - obj.lastModifiedMs < minAgeMs) continue;
		orphans.push(obj);
	}

	orphans.sort((a, b) => (a.lastModifiedMs ?? 0) - (b.lastModifiedMs ?? 0));

	let avatarCount = 0;
	let broadcastCount = 0;
	let otherCount = 0;
	let totalBytes = 0;
	for (const item of orphans) {
		if (item.key.startsWith('avatars/')) avatarCount += 1;
		else if (item.key.startsWith('broadcasts/')) broadcastCount += 1;
		else otherCount += 1;
		totalBytes += Math.max(0, item.size);
	}

	return {
		orphans,
		totalCount: orphans.length,
		avatarCount,
		broadcastCount,
		otherCount,
		totalBytes
	};
}

export function extractStringValues(
	input: unknown,
	out = new Set<string>(),
	depth = 0
): Set<string> {
	if (depth > 10 || input == null) return out;
	if (typeof input === 'string') {
		const trimmed = input.trim();
		if (trimmed) out.add(trimmed);
		return out;
	}
	if (Array.isArray(input)) {
		for (const item of input) extractStringValues(item, out, depth + 1);
		return out;
	}
	if (typeof input === 'object') {
		for (const value of Object.values(input)) {
			extractStringValues(value, out, depth + 1);
		}
	}
	return out;
}

export function escapeSqlLike(value: string): string {
	return value.replace(/[\\%_]/g, (ch) => '\\' + ch);
}

export function buildKeyLikePatterns(key: string): string[] {
	const encodedUri = encodeURI(key);
	const encodedSegments = key.split('/').map(encodeURIComponent).join('/');
	return [...new Set([key, encodedUri, encodedSegments])]
		.filter(Boolean)
		.map((variant) => `%${escapeSqlLike(variant)}%`);
}

export function hasMatchingNormalizedKey(
	values: Iterable<string | null | undefined>,
	targetKey: string,
	allowedOrigins: ReadonlySet<string>
): boolean {
	for (const raw of values) {
		const value = typeof raw === 'string' ? raw.trim() : '';
		if (!value) continue;
		if (extractStorageKey(value, allowedOrigins) === targetKey) {
			return true;
		}
	}
	return false;
}

async function isStorageKeyReferenced(
	key: string,
	allowedOrigins: ReadonlySet<string>,
	options?: { excludeBroadcastId?: string; excludeUserId?: string }
): Promise<boolean> {
	const LIMIT = 20;
	const patterns = buildKeyLikePatterns(key);
	if (patterns.length === 0) return true;

	const matchesKey = (col: Parameters<typeof like>[0]) =>
		or(...patterns.map((pattern) => like(col, pattern)));

	const [
		bookRows,
		volumeRows,
		chapterRows,
		versionRows,
		illustrationRows,
		broadcastRows,
		avatarRows,
		notificationRows,
		sitePageRows,
		siteSettingRows,
		stickerRows,
		gifRows,
		messageRows,
		deliveryRows,
		translatorRows
	] = await Promise.all([
		db
			.select({
				coverUrl: books.coverUrl,
				homeImageUrl: books.homeImageUrl,
				homeVideoUrl: books.homeVideoUrl
			})
			.from(books)
			.where(
				or(
					matchesKey(books.coverUrl),
					matchesKey(books.homeImageUrl),
					matchesKey(books.homeVideoUrl)
				)
			)
			.limit(LIMIT),
		db
			.select({ coverUrl: volumes.coverUrl })
			.from(volumes)
			.where(matchesKey(volumes.coverUrl))
			.limit(LIMIT),
		db
			.select({ audioUrl: chapters.audioUrl })
			.from(chapters)
			.where(matchesKey(chapters.audioUrl))
			.limit(LIMIT),
		db
			.select({ audioUrl: chapterAudioVersions.audioUrl })
			.from(chapterAudioVersions)
			.where(matchesKey(chapterAudioVersions.audioUrl))
			.limit(LIMIT),
		db
			.select({ imageUrl: illustrations.imageUrl })
			.from(illustrations)
			.where(matchesKey(illustrations.imageUrl))
			.limit(LIMIT),
		db
			.select({ coverUrl: broadcasts.coverUrl })
			.from(broadcasts)
			.where(
				and(
					matchesKey(broadcasts.coverUrl),
					options?.excludeBroadcastId ? ne(broadcasts.id, options.excludeBroadcastId) : undefined
				)
			)
			.limit(LIMIT),
		db
			.select({
				customAvatar: user.customAvatar,
				image: user.image,
				telegramAvatar: user.telegramAvatar,
				discordAvatar: user.discordAvatar
			})
			.from(user)
			.where(
				and(
					or(
						matchesKey(user.customAvatar),
						matchesKey(user.image),
						matchesKey(user.telegramAvatar),
						matchesKey(user.discordAvatar)
					),
					options?.excludeUserId ? ne(user.id, options.excludeUserId) : undefined
				)
			)
			.limit(LIMIT),
		db
			.select({ imageUrl: notifications.imageUrl })
			.from(notifications)
			.where(matchesKey(notifications.imageUrl))
			.limit(LIMIT),
		db.select({ data: sitePages.data }).from(sitePages).limit(20),
		db.select({ value: siteSettings.value }).from(siteSettings).limit(50),
		db
			.select({ mediaUrl: broadcastStickers.mediaUrl })
			.from(broadcastStickers)
			.where(matchesKey(broadcastStickers.mediaUrl))
			.limit(LIMIT),
		db
			.select({ mediaUrl: broadcastGifs.mediaUrl })
			.from(broadcastGifs)
			.where(matchesKey(broadcastGifs.mediaUrl))
			.limit(LIMIT),
		db
			.select({ imageUrl: broadcastMessages.linkImage })
			.from(broadcastMessages)
			.where(matchesKey(broadcastMessages.linkImage))
			.limit(LIMIT),
		db
			.select({ imageUrl: telegramDeliveries.imageUrl })
			.from(telegramDeliveries)
			.where(matchesKey(telegramDeliveries.imageUrl))
			.limit(LIMIT),
		db.select({ url: translators.url, links: translators.links }).from(translators).limit(50)
	]);

	if (
		bookRows.length >= LIMIT ||
		volumeRows.length >= LIMIT ||
		chapterRows.length >= LIMIT ||
		versionRows.length >= LIMIT ||
		illustrationRows.length >= LIMIT ||
		broadcastRows.length >= LIMIT ||
		avatarRows.length >= LIMIT ||
		notificationRows.length >= LIMIT ||
		stickerRows.length >= LIMIT ||
		gifRows.length >= LIMIT ||
		messageRows.length >= LIMIT ||
		deliveryRows.length >= LIMIT
	) {
		return true;
	}

	const values = new Set<string>();
	for (const row of bookRows) {
		if (row.coverUrl) values.add(row.coverUrl);
		if (row.homeImageUrl) values.add(row.homeImageUrl);
		if (row.homeVideoUrl) values.add(row.homeVideoUrl);
	}
	for (const row of volumeRows) if (row.coverUrl) values.add(row.coverUrl);
	for (const row of chapterRows) if (row.audioUrl) values.add(row.audioUrl);
	for (const row of versionRows) if (row.audioUrl) values.add(row.audioUrl);
	for (const row of illustrationRows) if (row.imageUrl) values.add(row.imageUrl);
	for (const row of broadcastRows) if (row.coverUrl) values.add(row.coverUrl);
	for (const row of avatarRows) {
		for (const avatar of [row.customAvatar, row.image, row.telegramAvatar, row.discordAvatar]) {
			if (avatar) values.add(avatar);
		}
	}
	for (const row of notificationRows) if (row.imageUrl) values.add(row.imageUrl);
	for (const row of messageRows) if (row.imageUrl) values.add(row.imageUrl);
	for (const row of deliveryRows) if (row.imageUrl) values.add(row.imageUrl);
	for (const row of translatorRows) {
		if (row.url) values.add(row.url);
		extractStringValues(row.links, values);
	}
	for (const row of sitePageRows) extractStringValues(row.data, values);
	for (const row of siteSettingRows) extractStringValues(row.value, values);
	appendChatMediaReferenceUrls(values, stickerRows, gifRows);

	return hasMatchingNormalizedKey(values, key, allowedOrigins);
}

async function deleteKeyIfUnused(
	key: string,
	allowedOrigins: ReadonlySet<string>,
	options?: { excludeBroadcastId?: string; excludeUserId?: string }
): Promise<boolean> {
	try {
		if (await isStorageKeyReferenced(key, allowedOrigins, options)) {
			return false;
		}
	} catch {
		return false;
	}
	return deleteFromStorage(key).catch(() => false);
}

/**
 * Deletes candidate media objects only after verifying that no entity in the DB
 * still points to the same normalized storage key.
 */
export async function deleteUnusedStorageMedia(
	candidateUrls: ReadonlyArray<string | null | undefined>
): Promise<number> {
	const rawUrls = [
		...new Set(
			candidateUrls.map((value) => (typeof value === 'string' ? value.trim() : '')).filter(Boolean)
		)
	];
	if (rawUrls.length === 0) return 0;

	try {
		// Collect all references once per call instead of scanning every content table
		// with LIKE queries for each candidate key (COR-16).
		const { allowedOrigins, referencedKeys } = await collectReferencedStorageKeys();
		const keys = new Set<string>();
		for (const url of rawUrls) {
			const key = extractStorageKey(url, allowedOrigins);
			if (key) keys.add(key);
		}

		let deleted = 0;
		for (const key of keys) {
			if (referencedKeys.has(key)) continue;
			if (await deleteFromStorage(key).catch(() => false)) deleted += 1;
		}
		return deleted;
	} catch {
		// Fail closed: without a trustworthy reference scan, never delete a file.
		return 0;
	}
}
/**
 * Deletes a broadcast cover from storage ONLY when its key belongs to `broadcasts/`
 * and no other entity in the DB references it.
 */
export async function maybeDeleteUnusedBroadcastCover(
	oldCoverUrl: string | null | undefined,
	excludeBroadcastId?: string
): Promise<boolean> {
	if (!oldCoverUrl) return false;
	const allowedOrigins = await getAllowedMediaOrigins();
	const key = extractStorageKey(oldCoverUrl, allowedOrigins);
	if (!key || !key.startsWith('broadcasts/')) return false;

	return deleteKeyIfUnused(key, allowedOrigins, { excludeBroadcastId });
}

/**
 * Deletes a user avatar from storage ONLY when its key belongs to `avatars/`
 * and no other entity in the DB references it.
 */
export async function maybeDeleteUnusedAvatar(
	oldAvatarUrl: string | null | undefined,
	excludeUserId?: string
): Promise<boolean> {
	if (!oldAvatarUrl) return false;
	const allowedOrigins = await getAllowedMediaOrigins();
	const key = extractStorageKey(oldAvatarUrl, allowedOrigins);
	if (!key || !key.startsWith('avatars/')) return false;

	return deleteKeyIfUnused(key, allowedOrigins, { excludeUserId });
}

export async function collectReferencedStorageKeys(): Promise<{
	allowedOrigins: Set<string>;
	referencedKeys: Set<string>;
}> {
	const [
		allowedOrigins,
		avatarRows,
		broadcastRows,
		bookRows,
		volumeRows,
		chapterRows,
		versionRows,
		illustrationRows,
		notificationRows,
		sitePageRows,
		siteSettingRows,
		stickerRows,
		gifRows,
		messageRows,
		deliveryRows,
		translatorRows
	] = await Promise.all([
		getAllowedMediaOrigins(),
		db
			.select({
				url: user.customAvatar,
				image: user.image,
				telegramAvatar: user.telegramAvatar,
				discordAvatar: user.discordAvatar
			})
			.from(user),
		db.select({ url: broadcasts.coverUrl }).from(broadcasts).where(isNotNull(broadcasts.coverUrl)),
		db
			.select({
				coverUrl: books.coverUrl,
				homeImageUrl: books.homeImageUrl,
				homeVideoUrl: books.homeVideoUrl
			})
			.from(books),
		db.select({ url: volumes.coverUrl }).from(volumes).where(isNotNull(volumes.coverUrl)),
		db.select({ url: chapters.audioUrl }).from(chapters).where(isNotNull(chapters.audioUrl)),
		db
			.select({ url: chapterAudioVersions.audioUrl })
			.from(chapterAudioVersions)
			.where(isNotNull(chapterAudioVersions.audioUrl)),
		db
			.select({ url: illustrations.imageUrl })
			.from(illustrations)
			.where(isNotNull(illustrations.imageUrl)),
		db
			.select({ url: notifications.imageUrl })
			.from(notifications)
			.where(isNotNull(notifications.imageUrl)),
		db.select({ data: sitePages.data }).from(sitePages).limit(50),
		db.select({ value: siteSettings.value }).from(siteSettings).limit(100),
		db
			.select({ mediaUrl: broadcastStickers.mediaUrl })
			.from(broadcastStickers)
			.where(isNotNull(broadcastStickers.mediaUrl)),
		db
			.select({ mediaUrl: broadcastGifs.mediaUrl })
			.from(broadcastGifs)
			.where(isNotNull(broadcastGifs.mediaUrl)),
		db
			.select({ url: broadcastMessages.linkImage })
			.from(broadcastMessages)
			.where(isNotNull(broadcastMessages.linkImage)),
		db
			.select({ url: telegramDeliveries.imageUrl })
			.from(telegramDeliveries)
			.where(isNotNull(telegramDeliveries.imageUrl)),
		db.select({ url: translators.url, links: translators.links }).from(translators)
	]);

	const referencedUrls = new Set<string>();
	for (const row of bookRows) {
		if (row.coverUrl?.trim()) referencedUrls.add(row.coverUrl.trim());
		if (row.homeImageUrl?.trim()) referencedUrls.add(row.homeImageUrl.trim());
		if (row.homeVideoUrl?.trim()) referencedUrls.add(row.homeVideoUrl.trim());
	}
	for (const row of avatarRows) {
		for (const avatar of [row.url, row.image, row.telegramAvatar, row.discordAvatar]) {
			if (avatar?.trim()) referencedUrls.add(avatar.trim());
		}
	}
	for (const row of [
		...broadcastRows,
		...volumeRows,
		...chapterRows,
		...versionRows,
		...illustrationRows,
		...notificationRows,
		...messageRows,
		...deliveryRows
	]) {
		const url = row.url?.trim();
		if (url) referencedUrls.add(url);
	}
	for (const row of translatorRows) {
		if (row.url?.trim()) referencedUrls.add(row.url.trim());
		extractStringValues(row.links, referencedUrls);
	}
	for (const row of sitePageRows) extractStringValues(row.data, referencedUrls);
	for (const row of siteSettingRows) extractStringValues(row.value, referencedUrls);
	appendChatMediaReferenceUrls(referencedUrls, stickerRows, gifRows);

	const referencedKeys = new Set<string>();
	for (const url of referencedUrls) {
		const key = extractStorageKey(url, allowedOrigins);
		if (key) referencedKeys.add(key);
	}
	return { allowedOrigins, referencedKeys };
}

export async function scanOrphanUserUploads(
	minAgeMs = ORPHAN_MIN_AGE_MS,
	scope: OrphanScanScope = 'user_uploads'
): Promise<OrphanScanResult> {
	const [{ referencedKeys }, scanResults] = await Promise.all([
		collectReferencedStorageKeys(),
		scope === 'all'
			? Promise.all([listObjectsByPrefix('', 25)])
			: Promise.all([
					listObjectsByPrefix('avatars/'),
					listObjectsByPrefix('broadcasts/'),
					listObjectsByPrefix('chat/')
				])
	]);

	const objects = scanResults.flatMap((res) => res.objects);
	const truncated = scanResults.some((res) => res.truncated);
	const source = scanResults.find((res) => res.source !== 'none')?.source ?? 'none';

	const selection = selectOrphanUserUploads(objects, referencedKeys, Date.now(), minAgeMs, scope);

	return {
		...selection,
		scope,
		truncated,
		source,
		minAgeHours: Math.max(1, Math.round(minAgeMs / (60 * 60 * 1000))),
		sampleKeys: selection.orphans.slice(0, 15).map((item) => ({
			key: item.key,
			size: item.size,
			lastModified: item.lastModifiedMs ? new Date(item.lastModifiedMs).toISOString() : null
		}))
	};
}

export async function deleteOrphanUserUploads(
	minAgeMs = ORPHAN_MIN_AGE_MS,
	maxDelete = 500,
	scope: OrphanScanScope = 'user_uploads'
): Promise<OrphanDeleteResult> {
	const scan = await scanOrphanUserUploads(minAgeMs, scope);
	const targets = scan.orphans.slice(0, maxDelete);

	let deletedCount = 0;
	let failedCount = 0;
	let freedBytes = 0;
	const deletedKeys: string[] = [];

	const concurrency = 10;
	let idx = 0;
	const workers = Array.from({ length: Math.min(concurrency, targets.length) }, async () => {
		while (idx < targets.length) {
			const item = targets[idx++];
			if (!item) continue;
			const ok = await deleteFromStorage(item.key).catch(() => false);
			if (ok) {
				deletedCount += 1;
				freedBytes += Math.max(0, item.size);
				deletedKeys.push(item.key);
			} else {
				failedCount += 1;
			}
		}
	});
	await Promise.all(workers);

	for (let i = 0; i < deletedKeys.length; i += 100) {
		await db
			.delete(mediaAssets)
			.where(inArray(mediaAssets.key, deletedKeys.slice(i, i + 100)))
			.catch(() => {});
	}

	return {
		deletedCount,
		failedCount,
		freedBytes,
		remainingCount: Math.max(0, scan.totalCount - targets.length + failedCount)
	};
}
