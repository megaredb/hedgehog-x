import {
	normalizePickerText,
	volumeSearchText,
	type PickerBook,
	type PickerChapter,
	type PickerVolume
} from '$lib/features/broadcasts/ui/chapter-picker-search';

export interface PickerVolumeGroup {
	volume: PickerVolume;
	/** Chapters visible under the current query (all published chapters when empty). */
	chapters: PickerChapter[];
}

export interface PickerBookGroup {
	book: PickerBook;
	volumes: PickerVolumeGroup[];
}

/** Published chapters of a volume that the multi-select dialog may list and toggle. */
export function selectableVolumeChapters(volume: PickerVolume): PickerChapter[] {
	return volume.chapters.filter((chapter) => chapter.published !== false);
}

/**
 * Keeps `том N` / `глава N` as one term so `том 1` does not match a chapter #1
 * inside volume 2 just because both tokens occur somewhere in the breadcrumb.
 */
function queryTerms(query: string): string[] {
	const tokens = normalizePickerText(query).split(' ').filter(Boolean);
	const terms: string[] = [];
	for (let index = 0; index < tokens.length; index += 1) {
		const token = tokens[index];
		const next = tokens[index + 1];
		if ((token === 'том' || token === 'глава') && next && /^\d+$/.test(next)) {
			terms.push(`${token} ${next}`);
			index += 1;
		} else if (token) {
			terms.push(token);
		}
	}
	return terms;
}

/**
 * Filters the broadcast library for the multi-select dialog. Every whitespace-separated
 * token must match somewhere in the book/volume/chapter breadcrumb; a book/volume match
 * therefore keeps all its published chapters (same semantics as the single picker search).
 */
export function filterPickerLibrary(
	books: readonly PickerBook[],
	query: string
): PickerBookGroup[] {
	const terms = queryTerms(query);
	const groups: PickerBookGroup[] = [];
	for (const book of books) {
		const volumes: PickerVolumeGroup[] = [];
		for (const volume of book.volumes) {
			const chapters = selectableVolumeChapters(volume);
			if (chapters.length === 0) continue;
			const visible =
				terms.length === 0
					? chapters
					: chapters.filter((chapter) => {
							const haystack = normalizePickerText(
								[
									book.title,
									volumeSearchText(volume),
									`${chapter.chapterNumber}. ${chapter.title}`,
									`глава ${chapter.chapterNumber}`
								].join(' ')
							);
							return terms.every((term) => haystack.includes(term));
						});
			if (visible.length > 0) volumes.push({ volume, chapters: visible });
		}
		if (volumes.length > 0) groups.push({ book, volumes });
	}
	return groups;
}

export type VolumeSelectionState = 'none' | 'some' | 'all';

/** Selectable chapters of a volume minus those locked for the current broadcast. */
export function editableVolumeChapters(
	volume: PickerVolume,
	isDisabled: (chapterId: string) => boolean = () => false
): PickerChapter[] {
	return selectableVolumeChapters(volume).filter((chapter) => !isDisabled(chapter.id));
}

/** Volume checkbox state: checked (all), indeterminate (some), unchecked (none). */
export function getVolumeSelectionState(
	volume: PickerVolume,
	selected: ReadonlySet<string>,
	isDisabled: (chapterId: string) => boolean = () => false
): VolumeSelectionState {
	const chapters = editableVolumeChapters(volume, isDisabled);
	if (chapters.length === 0) return 'none';
	let selectedCount = 0;
	for (const chapter of chapters) {
		if (selected.has(chapter.id)) selectedCount += 1;
	}
	if (selectedCount === 0) return 'none';
	return selectedCount === chapters.length ? 'all' : 'some';
}

export interface ChapterSelectionToggleResult {
	selectedIds: string[];
	/** The toggle would exceed the remaining program limit and was rejected. */
	limited: boolean;
}

/** Adds a chapter to the end of the selection order or removes it. */
export function toggleChapterSelection(
	selectedIds: readonly string[],
	chapterId: string,
	checked: boolean,
	limit: number
): ChapterSelectionToggleResult {
	if (!checked) {
		return { selectedIds: selectedIds.filter((id) => id !== chapterId), limited: false };
	}
	if (selectedIds.includes(chapterId)) return { selectedIds: [...selectedIds], limited: false };
	if (selectedIds.length >= Math.max(0, limit)) {
		return { selectedIds: [...selectedIds], limited: true };
	}
	return { selectedIds: [...selectedIds, chapterId], limited: false };
}

/**
 * Checks/unchecks every published chapter of a volume (regardless of the search filter).
 * Newly selected chapters are appended in volume order; removing keeps the others' order.
 */
export function toggleVolumeSelection(
	selectedIds: readonly string[],
	volume: PickerVolume,
	checked: boolean,
	limit: number,
	isDisabled: (chapterId: string) => boolean = () => false
): ChapterSelectionToggleResult {
	const chapterIds = editableVolumeChapters(volume, isDisabled).map((chapter) => chapter.id);
	if (!checked) {
		const removed = new Set(chapterIds);
		return { selectedIds: selectedIds.filter((id) => !removed.has(id)), limited: false };
	}
	const selected = new Set(selectedIds);
	const additions = chapterIds.filter((id) => !selected.has(id));
	if (selectedIds.length + additions.length > Math.max(0, limit)) {
		return { selectedIds: [...selectedIds], limited: true };
	}
	return { selectedIds: [...selectedIds, ...additions], limited: false };
}

/** Distinct volumes that have at least one selected published chapter. */
export function countSelectedVolumes(
	library: readonly PickerBook[],
	selectedIds: readonly string[]
): number {
	const selected = new Set(selectedIds);
	let volumes = 0;
	for (const book of library) {
		for (const volume of book.volumes) {
			if (selectableVolumeChapters(volume).some((chapter) => selected.has(chapter.id))) {
				volumes += 1;
			}
		}
	}
	return volumes;
}
