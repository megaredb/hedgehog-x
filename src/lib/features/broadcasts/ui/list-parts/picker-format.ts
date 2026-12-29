import { strings } from '$lib/shared/constants';
import { pluralRu } from '$lib/shared/lib/utils';
import type { PickerChapter } from '../chapter-picker-search';

/** Short duration used inside the chapter picker lists. */
export function formatPickerDuration(seconds: number): string {
	const safe = Math.max(0, Math.floor(seconds));
	const minutes = Math.floor(safe / 60);
	return minutes > 0
		? strings.broadcasts.durationMinShort(minutes)
		: strings.broadcasts.durationSecShort(safe);
}

export function formatPickerChapterCount(count: number): string {
	return `${count} ${pluralRu(count, ...strings.broadcasts.programChapterForms)}`;
}

export function formatPickerChapterAccCount(count: number): string {
	return `${count} ${pluralRu(count, ...strings.broadcasts.programChapterAccForms)}`;
}

export function formatPickerVolumeCount(count: number): string {
	return `${count} ${pluralRu(count, ...strings.broadcasts.programVolumeForms)}`;
}

/** Chapter number + title; optionally marks an unpublished chapter shown in admin pickers. */
export function formatPickerChapterTitle(
	chapter: Pick<PickerChapter, 'chapterNumber' | 'title' | 'published'>,
	options: { hiddenSuffix?: boolean } = {}
): string {
	const suffix =
		options.hiddenSuffix && chapter.published === false
			? strings.broadcasts.chapterHiddenSuffix
			: '';
	return `${chapter.chapterNumber}. ${chapter.title}${suffix}`;
}
