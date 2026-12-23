import {
	db,
	type OfflineBook,
	type OfflineBookmark,
	type OfflineChapter,
	type OfflineChapterAudioVersion,
	type OfflineHistoryEntry,
	type OfflineVolume
} from '$lib/features/offline-db';

export interface EnrichedChapterContext {
	chapter?: OfflineChapter;
	volume?: OfflineVolume;
	book?: OfflineBook;
	version?: OfflineChapterAudioVersion;
	hasMultipleVersions: boolean;
}

export type EnrichedBookmark = OfflineBookmark & EnrichedChapterContext;
export type EnrichedHistoryEntry = OfflineHistoryEntry & EnrichedChapterContext;

export interface ChapterLinkedItem {
	chapterId: string;
	versionId?: string;
}

export interface EnrichmentRows {
	versions: OfflineChapterAudioVersion[];
	chapters: OfflineChapter[];
	volumes: OfflineVolume[];
	books: OfflineBook[];
}

/** Pure enrichment: order follows `entries`, context is looked up through maps. */
export function enrichChapterEntriesFromRows<T extends ChapterLinkedItem>(
	entries: readonly T[],
	rows: EnrichmentRows
): Array<T & EnrichedChapterContext> {
	const chapterMap = new Map(rows.chapters.map((chapter) => [chapter.id, chapter]));
	const volumeMap = new Map(rows.volumes.map((volume) => [volume.id, volume]));
	const bookMap = new Map(rows.books.map((book) => [book.id, book]));
	const versionMap = new Map(
		rows.versions.map((version) => [version.chapterId + ':' + version.versionId, version])
	);
	const alternativeVolumeIds = new Set(
		rows.versions
			.filter((version) => version.versionId !== 'default')
			.map((version) => chapterMap.get(version.chapterId)?.volumeId)
			.filter((volumeId): volumeId is string => Boolean(volumeId))
	);

	return entries.map((entry) => {
		const chapter = chapterMap.get(entry.chapterId);
		const volume = chapter ? volumeMap.get(chapter.volumeId) : undefined;
		const book = volume ? bookMap.get(volume.bookId) : undefined;
		const version = versionMap.get(entry.chapterId + ':' + (entry.versionId ?? 'default'));
		return {
			...entry,
			chapter,
			volume,
			book,
			version,
			hasMultipleVersions: volume ? alternativeVolumeIds.has(volume.id) : false
		};
	});
}

/**
 * Bulk-loads chapter → volume → book → version context for bookmark/history rows.
 * Uses `bulkGet` instead of per-row Dexie reads, so the page does not run an N+1 query.
 */
export async function enrichChapterEntries<T extends ChapterLinkedItem>(
	entries: readonly T[]
): Promise<Array<T & EnrichedChapterContext>> {
	const versions = await db.chapterAudioVersions.toArray();
	const alternativeChapterIds = [
		...new Set(
			versions
				.filter((version) => version.versionId !== 'default')
				.map((version) => version.chapterId)
		)
	];
	const chapterIds = [
		...new Set([...entries.map((entry) => entry.chapterId), ...alternativeChapterIds])
	];
	const chapters = (await db.chapters.bulkGet(chapterIds)).filter(
		(chapter): chapter is OfflineChapter => chapter !== undefined
	);
	const volumeIds = [...new Set(chapters.map((chapter) => chapter.volumeId))];
	const volumes = (await db.volumes.bulkGet(volumeIds)).filter(
		(volume): volume is OfflineVolume => volume !== undefined
	);
	const bookIds = [...new Set(volumes.map((volume) => volume.bookId))];
	const books = (await db.books.bulkGet(bookIds)).filter(
		(book): book is OfflineBook => book !== undefined
	);

	return enrichChapterEntriesFromRows(entries, { versions, chapters, volumes, books });
}
