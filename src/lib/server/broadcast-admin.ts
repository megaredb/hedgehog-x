import { and, asc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { books, chapterAudioVersions, chapters, volumes } from '$lib/server/db/schema';
import type { PickerBook, PickerChapter, PickerVolume } from '$lib/types/broadcast-picker';

/** Chapter snapshot stored in broadcast_items for the admin single-chapter editor. */
export interface BroadcastItemSnapshotValues {
	chapterId: string;
	title: string;
	chapterNumber: number;
	volumeId: string;
	volumeTitle: string;
	bookId: string;
	bookTitle: string;
	audioUrl: string;
	durationSeconds: number;
}

/** Loads the chapter snapshot stored in broadcast_items for the admin single-chapter editor. */
export async function loadBroadcastItemSnapshot(
	chapterId: string,
	versionId: string
): Promise<BroadcastItemSnapshotValues | null> {
	const [row] = await db
		.select({
			chapterId: chapters.id,
			title: chapters.title,
			chapterNumber: chapters.chapterNumber,
			volumeId: volumes.id,
			volumeTitle: volumes.title,
			bookId: books.id,
			bookTitle: books.title,
			chapterAudioUrl: chapters.audioUrl,
			chapterDurationSeconds: chapters.durationSeconds,
			versionAudioUrl: chapterAudioVersions.audioUrl,
			versionDurationSeconds: chapterAudioVersions.durationSeconds
		})
		.from(chapters)
		.innerJoin(volumes, eq(volumes.id, chapters.volumeId))
		.innerJoin(books, eq(books.id, volumes.bookId))
		.leftJoin(
			chapterAudioVersions,
			and(
				eq(chapterAudioVersions.chapterId, chapters.id),
				eq(chapterAudioVersions.versionId, versionId)
			)
		)
		.where(eq(chapters.id, chapterId))
		.limit(1);
	if (!row) return null;
	return {
		chapterId: row.chapterId,
		title: row.title,
		chapterNumber: row.chapterNumber,
		volumeId: row.volumeId,
		volumeTitle: row.volumeTitle,
		bookId: row.bookId,
		bookTitle: row.bookTitle,
		audioUrl: row.versionAudioUrl ?? row.chapterAudioUrl,
		durationSeconds: row.versionDurationSeconds ?? row.chapterDurationSeconds
	};
}

export interface AdminBroadcastLibraryOptions {
	/**
	 * List unpublished volumes/chapters too (default true — admin pickers work with drafts).
	 * Set to false to return only the published catalog.
	 */
	includeUnpublished?: boolean;
	/**
	 * Add `published` to every chapter so the single-chapter picker can mark drafts.
	 * The program editor omits it: its multi-select treats `published !== false` as selectable.
	 */
	includePublishedFlag?: boolean;
}

/** Admin chapter picker library: book → volume → chapter cascade without voice versions. */
export async function loadAdminBroadcastLibrary(
	options: AdminBroadcastLibraryOptions = {}
): Promise<PickerBook[]> {
	const includeUnpublished = options.includeUnpublished ?? true;
	const includePublishedFlag = options.includePublishedFlag ?? false;
	// One joined query plus Map grouping (O(rows)) instead of three full-table reads with
	// nested O(books × volumes × chapters) filter passes on every admin broadcasts load.
	const rows = await db
		.select({
			bookId: books.id,
			bookTitle: books.title,
			bookCoverUrl: books.coverUrl,
			volumeId: volumes.id,
			volumeTitle: volumes.title,
			volumeNumber: volumes.volumeNumber,
			volumeSortOrder: volumes.sortOrder,
			volumeCoverUrl: volumes.coverUrl,
			volumeDisplayLabel: volumes.displayLabel,
			volumeBadgeLabel: volumes.badgeLabel,
			chapterId: chapters.id,
			chapterTitle: chapters.title,
			chapterNumber: chapters.chapterNumber,
			chapterDurationSeconds: chapters.durationSeconds,
			chapterPublished: chapters.published
		})
		.from(books)
		.leftJoin(
			volumes,
			includeUnpublished
				? eq(volumes.bookId, books.id)
				: and(eq(volumes.bookId, books.id), eq(volumes.published, true))
		)
		.leftJoin(
			chapters,
			includeUnpublished
				? eq(chapters.volumeId, volumes.id)
				: and(eq(chapters.volumeId, volumes.id), eq(chapters.published, true))
		)
		.orderBy(
			asc(books.sortOrder),
			asc(books.title),
			asc(volumes.sortOrder),
			asc(volumes.volumeNumber),
			asc(volumes.title),
			asc(chapters.chapterNumber),
			asc(chapters.title)
		);
	const booksById = new Map<string, PickerBook>();
	const volumesById = new Map<string, PickerVolume>();
	const chaptersById = new Map<string, PickerChapter>();
	for (const row of rows) {
		let book = booksById.get(row.bookId);
		if (!book) {
			book = { id: row.bookId, title: row.bookTitle, coverUrl: row.bookCoverUrl, volumes: [] };
			booksById.set(row.bookId, book);
		}
		if (!row.volumeId) continue;
		let volume = volumesById.get(row.volumeId);
		if (!volume) {
			volume = {
				id: row.volumeId,
				title: row.volumeTitle ?? '',
				volumeNumber: row.volumeNumber,
				sortOrder: row.volumeSortOrder ?? undefined,
				displayLabel: row.volumeDisplayLabel,
				badgeLabel: row.volumeBadgeLabel,
				coverUrl: row.volumeCoverUrl,
				chapters: []
			};
			volumesById.set(row.volumeId, volume);
			book.volumes.push(volume);
		}
		if (!row.chapterId) continue;
		let chapter = chaptersById.get(row.chapterId);
		if (!chapter) {
			chapter = {
				id: row.chapterId,
				title: row.chapterTitle ?? '',
				chapterNumber: row.chapterNumber ?? 0,
				durationSeconds: row.chapterDurationSeconds ?? 0,
				versions: [],
				...(includePublishedFlag ? { published: row.chapterPublished ?? false } : {})
			};
			chaptersById.set(row.chapterId, chapter);
			volume.chapters.push(chapter);
		}
	}
	return [...booksById.values()];
}
