import { and, asc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { books, chapterAudioVersions, chapters, volumes } from '$lib/server/db/schema';
import type { PickerBook } from '$lib/components/broadcasts/chapter-picker-search';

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
	const [bookRows, volumeRows, chapterRows] = await Promise.all([
		db
			.select({ id: books.id, title: books.title, coverUrl: books.coverUrl })
			.from(books)
			.orderBy(asc(books.sortOrder), asc(books.title)),
		db
			.select({
				id: volumes.id,
				bookId: volumes.bookId,
				title: volumes.title,
				volumeNumber: volumes.volumeNumber,
				coverUrl: volumes.coverUrl,
				displayLabel: volumes.displayLabel,
				badgeLabel: volumes.badgeLabel
			})
			.from(volumes)
			.where(includeUnpublished ? undefined : eq(volumes.published, true))
			.orderBy(asc(volumes.sortOrder), asc(volumes.volumeNumber), asc(volumes.title)),
		db
			.select({
				id: chapters.id,
				volumeId: chapters.volumeId,
				title: chapters.title,
				chapterNumber: chapters.chapterNumber,
				durationSeconds: chapters.durationSeconds,
				published: chapters.published
			})
			.from(chapters)
			.where(includeUnpublished ? undefined : eq(chapters.published, true))
			.orderBy(asc(chapters.chapterNumber), asc(chapters.title))
	]);
	return bookRows.map((book) => ({
		...book,
		volumes: volumeRows
			.filter((volume) => volume.bookId === book.id)
			.map((volume) => ({
				...volume,
				chapters: chapterRows
					.filter((chapter) => chapter.volumeId === volume.id)
					.map((chapter) => ({
						id: chapter.id,
						volumeId: chapter.volumeId,
						title: chapter.title,
						chapterNumber: chapter.chapterNumber,
						durationSeconds: chapter.durationSeconds,
						...(includePublishedFlag ? { published: chapter.published } : {}),
						versions: []
					}))
			}))
	}));
}
