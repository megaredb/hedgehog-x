import { json } from '@sveltejs/kit';
import { asc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { books, chapters, illustrations, volumes } from '$lib/server/db/schema';
import { loadCompletionAudioSettings } from '$lib/server/site-settings';
import type { RequestHandler } from './$types';

const MANIFEST_TTL_MS = 60_000;
const manifestCache = new Map<string, { at: number; body: unknown }>();

export const GET: RequestHandler = async ({ locals }) => {
	const cacheKey = locals.user ? 'auth' : 'guest';
	const cached = manifestCache.get(cacheKey);
	if (cached && Date.now() - cached.at < MANIFEST_TTL_MS) {
		return json(cached.body, { headers: { 'Cache-Control': 'private, no-store' } });
	}

	const [bookRows, volumeRows, chapterRows, illustrationRows, completionAudio] = await Promise.all([
		db.select().from(books).orderBy(asc(books.sortOrder)),
		db
			.select()
			.from(volumes)
			.where(eq(volumes.published, true))
			.orderBy(asc(volumes.sortOrder), asc(volumes.volumeNumber)),
		db
			.select()
			.from(chapters)
			.where(eq(chapters.published, true))
			.orderBy(asc(chapters.chapterNumber)),
		db.select().from(illustrations).orderBy(asc(illustrations.sortOrder)),
		loadCompletionAudioSettings()
	]);
	const volumeIds = new Set(volumeRows.map((volume) => volume.id));
	const visibleChapterRows = chapterRows.filter((chapter) => volumeIds.has(chapter.volumeId));
	const visibleIllustrationRows = illustrationRows.filter((illustration) =>
		volumeIds.has(illustration.volumeId)
	);

	const pages = new Set<string>([
		'/',
		'/books',
		'/community',
		'/support',
		'/about',
		'/broadcasts',
		'/settings',
		'/downloads'
	]);
	for (const book of bookRows) {
		pages.add(`/books/${book.id}`);
		for (const volume of volumeRows.filter((row) => row.bookId === book.id)) {
			pages.add(`/books/${book.id}/${volume.id}`);
		}
	}

	if (locals.user) {
		for (const page of [
			'/bookmarks',
			'/history',
			'/downloads',
			'/profile',
			'/subscription',
			'/donors'
		]) {
			pages.add(page);
		}
	}

	const images = new Set<string>();
	const videos = new Set<string>();
	for (const book of bookRows) {
		if (book.coverUrl) images.add(book.coverUrl);
		if (book.homeImageUrl) images.add(book.homeImageUrl);
		if (book.homeVideoUrl) videos.add(book.homeVideoUrl);
	}
	for (const volume of volumeRows) {
		if (volume.coverUrl) images.add(volume.coverUrl);
	}
	for (const illustration of visibleIllustrationRows) {
		images.add(illustration.imageUrl);
	}

	const body = {
		version: 1,
		generatedAt: new Date().toISOString(),
		pages: [...pages],
		images: [...images],
		videos: [...videos],
		audio: completionAudio.enabled && completionAudio.url ? [completionAudio.url] : [],
		meta: {
			books: bookRows.map(({ id, title, coverUrl, homeImageUrl, homeVideoUrl }) => ({
				id,
				title,
				coverUrl,
				homeImageUrl,
				homeVideoUrl
			})),
			volumes: volumeRows.map(
				({ id, bookId, title, volumeNumber, sortOrder, displayLabel, badgeLabel, coverUrl }) => ({
					id,
					bookId,
					title,
					volumeNumber,
					sortOrder,
					displayLabel,
					badgeLabel,
					coverUrl
				})
			),
			chapters: visibleChapterRows.map(
				({ id, volumeId, title, chapterNumber, parentChapterId, partOrder, durationSeconds }) => ({
					id,
					volumeId,
					title,
					chapterNumber,
					parentChapterId,
					partOrder,
					durationSeconds
				})
			)
		}
	};
	manifestCache.set(cacheKey, { at: Date.now(), body });
	return json(body, { headers: { 'Cache-Control': 'private, no-store' } });
};
