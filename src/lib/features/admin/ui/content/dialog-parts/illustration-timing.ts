import type { AdminChapterOption } from '$lib/features/admin/ui/content/types';

export interface IllustrationTimingRow {
	chapterId: string;
	seconds: string;
}

export interface IllustrationTimingSeed {
	chapterId: string;
	showAtSeconds: number;
}

/** Rows shown in the editor: only chapters that still exist in this volume. */
export function buildIllustrationTimingRows(
	timings: readonly IllustrationTimingSeed[],
	chapters: readonly AdminChapterOption[]
): IllustrationTimingRow[] {
	const chapterIds = new Set(chapters.map((chapter) => chapter.id));
	return timings
		.filter((timing) => chapterIds.has(timing.chapterId))
		.map((timing) => ({ chapterId: timing.chapterId, seconds: String(timing.showAtSeconds) }));
}

/** Seconds for the hidden timings payload and all editor inputs. */
export function normalizeIllustrationTimingSeconds(
	value: string | number | null | undefined
): number {
	return Math.max(0, Math.floor(Number(value) || 0));
}

/** A chapter slider always spans at least one second. */
export function chapterTimingDuration(chapter: AdminChapterOption | undefined): number {
	return Math.max(1, Math.floor(chapter?.durationSeconds ?? 1));
}

export function timingDurationForChapter(
	chapters: readonly AdminChapterOption[],
	chapterId: string
): number {
	return chapterTimingDuration(chapters.find((chapter) => chapter.id === chapterId));
}

export function clampTimingSliderSeconds(seconds: string | number, duration: number): number {
	return Math.min(duration, normalizeIllustrationTimingSeconds(seconds));
}

export function serializeIllustrationTimings(
	rows: readonly IllustrationTimingRow[],
	chapters: readonly AdminChapterOption[]
): string {
	const chapterIds = new Set(chapters.map((chapter) => chapter.id));
	return JSON.stringify(
		rows
			.filter((row) => row.chapterId && chapterIds.has(row.chapterId))
			.map((row) => ({
				chapterId: row.chapterId,
				showAtSeconds: normalizeIllustrationTimingSeconds(row.seconds)
			}))
	);
}

/** Chapter ids already taken by the other rows (for disabled select options). */
export function usedTimingChapterIds(
	rows: readonly IllustrationTimingRow[],
	except?: IllustrationTimingRow
): Set<string> {
	const used = new Set<string>();
	for (const row of rows) {
		if (row !== except) used.add(row.chapterId);
	}
	return used;
}

/** Adds the first free chapter; null means every chapter already has a timing. */
export function addIllustrationTimingRow(
	rows: readonly IllustrationTimingRow[],
	chapters: readonly AdminChapterOption[]
): IllustrationTimingRow[] | null {
	const used = new Set(rows.map((row) => row.chapterId));
	const chapter = chapters.find((item) => !used.has(item.id));
	if (!chapter) return null;
	return [...rows, { chapterId: chapter.id, seconds: '0' }];
}

export function removeIllustrationTimingRow(
	rows: readonly IllustrationTimingRow[],
	index: number
): IllustrationTimingRow[] {
	return rows.filter((_, i) => i !== index);
}

export function setIllustrationTimingChapter(
	rows: readonly IllustrationTimingRow[],
	index: number,
	chapterId: string
): IllustrationTimingRow[] {
	return rows.map((row, i) => (i === index ? { ...row, chapterId } : row));
}

export function setIllustrationTimingSeconds(
	rows: readonly IllustrationTimingRow[],
	index: number,
	seconds: string
): IllustrationTimingRow[] {
	return rows.map((row, i) => (i === index ? { ...row, seconds } : row));
}
