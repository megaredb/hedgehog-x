import type {
	PickerBook,
	PickerChapterMatch,
	PickerSearchResult,
	PickerVolume
} from '$lib/shared/types';
import { strings } from '$lib/shared/constants';

export type {
	PickerBook,
	PickerChapter,
	PickerChapterMatch,
	PickerSearchResult,
	PickerVersion,
	PickerVolume
} from '$lib/shared/types';

export const PICKER_SEARCH_LIMIT = 60;

/** Case-insensitive search that also treats `ё` and `е` as the same letter. */
export function normalizePickerText(value: string): string {
	return value.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}

/** Searchable volume title/label/number text shared by the picker and multiselect. */
export function volumeSearchText(volume: PickerVolume): string {
	const parts = [volume.title, volume.displayLabel ?? '', volume.badgeLabel ?? ''];
	if (volume.volumeNumber != null) parts.push(`том ${volume.volumeNumber}`);
	return parts.join(' ');
}

/** Label shown for a volume in the broadcast chapter pickers. */
export function formatPickerVolumeLabel(volume: PickerVolume): string {
	return (
		volume.displayLabel?.trim() ||
		(volume.volumeNumber != null
			? strings.broadcasts.volumeNumberLabel(volume.volumeNumber)
			: strings.broadcasts.noNumberLabel)
	);
}

/**
 * Flat chapter search across the whole broadcast library. Every whitespace-separated
 * token has to match somewhere in the book/volume/chapter breadcrumb, so queries like
 * `повелитель том 1 пролог` or `глава 5` narrow the list predictably.
 */
export function searchPickerChapters(
	books: PickerBook[],
	query: string,
	limit = PICKER_SEARCH_LIMIT
): PickerSearchResult {
	const needle = normalizePickerText(query);
	if (!needle) return { matches: [], total: 0 };
	const tokens = needle.split(' ').filter(Boolean);
	const matches: PickerChapterMatch[] = [];
	let total = 0;
	for (const book of books) {
		for (const volume of book.volumes) {
			for (const chapter of volume.chapters) {
				const haystack = normalizePickerText(
					[
						book.title,
						volumeSearchText(volume),
						`глава ${chapter.chapterNumber}`,
						`${chapter.chapterNumber}. ${chapter.title}`
					].join(' ')
				);
				if (!tokens.every((token) => haystack.includes(token))) continue;
				total += 1;
				if (matches.length < limit) matches.push({ book, volume, chapter });
			}
		}
	}
	return { matches, total };
}
