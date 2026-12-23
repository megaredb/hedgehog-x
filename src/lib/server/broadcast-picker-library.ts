import { asc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	audioVersions,
	books,
	chapterAudioVersions,
	chapters,
	volumes
} from '$lib/server/db/schema';
import type { PickerBook } from '$lib/components/broadcasts/chapter-picker-search';

/** Published catalog for the chapter multi-select dialog (same shape as the pre-start editor). */
export async function loadBroadcastPickerLibrary(): Promise<PickerBook[]> {
	const [bookRows, volumeRows, chapterRows, versionRows] = await Promise.all([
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
				sortOrder: volumes.sortOrder,
				coverUrl: volumes.coverUrl,
				displayLabel: volumes.displayLabel,
				badgeLabel: volumes.badgeLabel
			})
			.from(volumes)
			.where(eq(volumes.published, true))
			.orderBy(asc(volumes.sortOrder), asc(volumes.volumeNumber), asc(volumes.title)),
		db
			.select({
				id: chapters.id,
				volumeId: chapters.volumeId,
				title: chapters.title,
				chapterNumber: chapters.chapterNumber,
				durationSeconds: chapters.durationSeconds
			})
			.from(chapters)
			.where(eq(chapters.published, true))
			.orderBy(asc(chapters.chapterNumber), asc(chapters.title)),
		db
			.select({
				chapterId: chapterAudioVersions.chapterId,
				versionId: chapterAudioVersions.versionId,
				title: chapterAudioVersions.title,
				durationSeconds: chapterAudioVersions.durationSeconds,
				label: audioVersions.label
			})
			.from(chapterAudioVersions)
			.innerJoin(audioVersions, eq(audioVersions.id, chapterAudioVersions.versionId))
			.innerJoin(chapters, eq(chapters.id, chapterAudioVersions.chapterId))
			.where(eq(chapters.published, true))
			.orderBy(asc(audioVersions.sortOrder), asc(chapterAudioVersions.createdAt))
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
						...chapter,
						versions: versionRows
							.filter((version) => version.chapterId === chapter.id)
							.map((version) => ({
								versionId: version.versionId,
								title: version.title,
								label: version.label,
								durationSeconds: version.durationSeconds
							}))
					}))
			}))
	}));
}
