import { and, eq, isNotNull, isNull, or } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/auth.schema';
import {
	books,
	broadcastGifs,
	broadcastItems,
	broadcastMessages,
	broadcasts,
	broadcastStickers,
	chapterAudioVersions,
	chapters,
	illustrations,
	notifications,
	sitePages,
	siteSettings,
	translators,
	volumes
} from '$lib/server/db/schema';
import { extractStringValues } from '$lib/server/storage/r2-orphans';
import { extractStorageKey, getAllowedMediaOrigins } from '$lib/server/storage/r2';

/** How long a process caches the public-reference snapshot (ms). */
export const PUBLIC_MEDIA_KEYS_TTL_MS = 15_000;

/**
 * Normalizes stored media references (canonical `/api/media/...`, `/uploads/...`,
 * allowed CDN/mirror URLs, bare keys) into storage keys.
 */
export function collectPublicMediaKeysFromUrls(
	urls: Iterable<string | null | undefined>,
	allowedOrigins: ReadonlySet<string>
): Set<string> {
	const keys = new Set<string>();
	for (const url of urls) {
		if (typeof url !== 'string' || !url.trim()) continue;
		const key = extractStorageKey(url, allowedOrigins);
		if (key) keys.add(key);
	}
	return keys;
}

/**
 * Loads every storage key referenced by PUBLIC content. Drafts, unpublished
 * volumes/chapters, hidden recordings, moment submissions, admin media-library
 * files and other non-public references are deliberately excluded.
 */
export async function loadPublicMediaReferenceKeys(): Promise<Set<string>> {
	const visibleBroadcast = or(
		isNull(broadcasts.endedAt),
		and(isNotNull(broadcasts.publishedAt), eq(broadcasts.saveRecording, true))
	);

	const [
		allowedOrigins,
		bookRows,
		volumeRows,
		chapterRows,
		versionRows,
		illustrationRows,
		broadcastRows,
		broadcastItemRows,
		stickerRows,
		gifRows,
		messageRows,
		notificationRows,
		avatarRows,
		sitePageRows,
		siteSettingRows,
		translatorRows
	] = await Promise.all([
		getAllowedMediaOrigins(),
		db
			.select({
				coverUrl: books.coverUrl,
				homeImageUrl: books.homeImageUrl,
				homeVideoUrl: books.homeVideoUrl
			})
			.from(books),
		db
			.select({ coverUrl: volumes.coverUrl })
			.from(volumes)
			.where(and(eq(volumes.published, true), isNotNull(volumes.coverUrl))),
		db
			.select({ audioUrl: chapters.audioUrl })
			.from(chapters)
			.innerJoin(volumes, eq(volumes.id, chapters.volumeId))
			.where(and(eq(chapters.published, true), eq(volumes.published, true))),
		db
			.select({ audioUrl: chapterAudioVersions.audioUrl })
			.from(chapterAudioVersions)
			.innerJoin(chapters, eq(chapters.id, chapterAudioVersions.chapterId))
			.innerJoin(volumes, eq(volumes.id, chapters.volumeId))
			.where(and(eq(chapters.published, true), eq(volumes.published, true))),
		db
			.select({ imageUrl: illustrations.imageUrl })
			.from(illustrations)
			.innerJoin(volumes, eq(volumes.id, illustrations.volumeId))
			.where(eq(volumes.published, true)),
		db
			.select({ coverUrl: broadcasts.coverUrl })
			.from(broadcasts)
			.where(and(visibleBroadcast, isNotNull(broadcasts.coverUrl))),
		db
			.select({ audioUrl: broadcastItems.audioUrl })
			.from(broadcastItems)
			.innerJoin(broadcasts, eq(broadcasts.id, broadcastItems.broadcastId))
			.where(visibleBroadcast),
		db
			.select({ mediaUrl: broadcastStickers.mediaUrl })
			.from(broadcastStickers)
			.where(isNotNull(broadcastStickers.mediaUrl)),
		db
			.select({ mediaUrl: broadcastGifs.mediaUrl })
			.from(broadcastGifs)
			.where(isNotNull(broadcastGifs.mediaUrl)),
		db
			.select({ imageUrl: broadcastMessages.linkImage })
			.from(broadcastMessages)
			.where(and(isNull(broadcastMessages.deletedAt), isNotNull(broadcastMessages.linkImage))),
		db
			.select({ imageUrl: notifications.imageUrl })
			.from(notifications)
			.where(isNotNull(notifications.imageUrl)),
		db
			.select({
				customAvatar: user.customAvatar,
				image: user.image,
				telegramAvatar: user.telegramAvatar,
				discordAvatar: user.discordAvatar
			})
			.from(user)
			.where(
				or(
					isNotNull(user.customAvatar),
					isNotNull(user.image),
					isNotNull(user.telegramAvatar),
					isNotNull(user.discordAvatar)
				)
			),
		db.select({ data: sitePages.data }).from(sitePages),
		db.select({ value: siteSettings.value }).from(siteSettings),
		db
			.select({ url: translators.url, links: translators.links })
			.from(translators)
			.where(eq(translators.enabled, true))
	]);

	const urls = new Set<string>();
	const add = (value: string | null | undefined) => {
		const trimmed = value?.trim();
		if (trimmed) urls.add(trimmed);
	};
	for (const row of bookRows) {
		add(row.coverUrl);
		add(row.homeImageUrl);
		add(row.homeVideoUrl);
	}
	for (const row of volumeRows) add(row.coverUrl);
	for (const row of chapterRows) add(row.audioUrl);
	for (const row of versionRows) add(row.audioUrl);
	for (const row of illustrationRows) add(row.imageUrl);
	for (const row of broadcastRows) add(row.coverUrl);
	for (const row of broadcastItemRows) add(row.audioUrl);
	for (const row of stickerRows) add(row.mediaUrl);
	for (const row of gifRows) add(row.mediaUrl);
	for (const row of messageRows) add(row.imageUrl);
	for (const row of notificationRows) add(row.imageUrl);
	for (const row of avatarRows) {
		add(row.customAvatar);
		add(row.image);
		add(row.telegramAvatar);
		add(row.discordAvatar);
	}
	for (const row of sitePageRows) extractStringValues(row.data, urls);
	for (const row of siteSettingRows) extractStringValues(row.value, urls);
	for (const row of translatorRows) {
		add(row.url);
		extractStringValues(row.links, urls);
	}

	return collectPublicMediaKeysFromUrls(urls, allowedOrigins);
}

export interface PublicMediaKeyCheckerOptions {
	load: () => Promise<Set<string>>;
	ttlMs?: number;
	now?: () => number;
}

/**
 * Creates a TTL-cached, single-flight checker over the public-reference
 * snapshot. DB errors fail closed (unreferenced => not public).
 */
export function createPublicMediaKeyChecker(
	options: PublicMediaKeyCheckerOptions
): (key: string) => Promise<boolean> {
	const ttlMs = options.ttlMs ?? PUBLIC_MEDIA_KEYS_TTL_MS;
	const now = options.now ?? Date.now;
	let cached: { keys: Set<string>; expiresAt: number } | null = null;
	let inFlight: Promise<Set<string>> | null = null;

	return async (key: string): Promise<boolean> => {
		if (!key) return false;
		if (cached && cached.expiresAt > now()) return cached.keys.has(key);
		if (!inFlight) {
			inFlight = options
				.load()
				.then((keys) => {
					cached = { keys, expiresAt: now() + ttlMs };
					return keys;
				})
				.finally(() => {
					inFlight = null;
				});
		}
		try {
			const keys = await inFlight;
			return keys.has(key);
		} catch {
			return false;
		}
	};
}

let defaultChecker: ((key: string) => Promise<boolean>) | null = null;

/** True when `key` is referenced by published/public content. */
export function isPublicMediaKey(key: string): Promise<boolean> {
	defaultChecker ??= createPublicMediaKeyChecker({ load: loadPublicMediaReferenceKeys });
	return defaultChecker(key);
}

/** Test helper: drop the process-wide snapshot. */
export function resetPublicMediaKeyCheckerForTests(): void {
	defaultChecker = null;
}
