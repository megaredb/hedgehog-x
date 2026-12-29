import type {
	PickerBook,
	PickerChapter,
	PickerVersion,
	PickerVolume
} from '$lib/features/broadcasts/ui/chapter-picker-search';

export interface PickerVolumeInfo {
	coverUrl: string | null;
	totalDurationSeconds: number;
}

export interface PickerChapterLocation {
	book: PickerBook;
	volume: PickerVolume;
	chapter: PickerChapter;
}

/** Sum of non-negative chapter durations — negative/NaN values are ignored. */
export function sumChapterDurations(chapters: readonly { durationSeconds: number }[]): number {
	return chapters.reduce((sum, chapter) => sum + Math.max(0, chapter.durationSeconds), 0);
}

export function volumeDurationSeconds(volume: PickerVolume): number {
	return sumChapterDurations(volume.chapters);
}

/** Chapter id -> all voice versions of that chapter across the library. */
export function buildChapterVersionIndex(
	library: readonly PickerBook[]
): Map<string, PickerVersion[]> {
	const index = new Map<string, PickerVersion[]>();
	for (const book of library) {
		for (const volume of book.volumes) {
			for (const chapter of volume.chapters) index.set(chapter.id, chapter.versions);
		}
	}
	return index;
}

/** Chapter id -> its volume cover and the whole volume duration (same for all its chapters). */
export function buildVolumeInfoIndex(
	library: readonly PickerBook[]
): Map<string, PickerVolumeInfo> {
	const index = new Map<string, PickerVolumeInfo>();
	for (const book of library) {
		for (const volume of book.volumes) {
			const info: PickerVolumeInfo = {
				coverUrl: volume.coverUrl ?? null,
				totalDurationSeconds: volumeDurationSeconds(volume)
			};
			for (const chapter of volume.chapters) index.set(chapter.id, info);
		}
	}
	return index;
}

/** Finds the book/volume/chapter triple for a chapter id (first match in library order). */
export function findPickerChapter(
	library: readonly PickerBook[],
	chapterId: string | null
): PickerChapterLocation | null {
	if (!chapterId) return null;
	for (const book of library) {
		for (const volume of book.volumes) {
			const chapter = volume.chapters.find((item) => item.id === chapterId);
			if (chapter) return { book, volume, chapter };
		}
	}
	return null;
}
