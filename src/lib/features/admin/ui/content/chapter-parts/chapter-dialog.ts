import { adminStrings } from '$lib/shared/constants';
import { formatBytes, formatDuration } from '$lib/shared/lib/utils';
import type {
	AdminArchiveTrack,
	AdminAudioVersion,
	AdminChapter,
	AdminChapterOption
} from '../types';

/** Form values restored whenever the edited chapter changes. */
export interface ChapterDialogValues {
	chapterNumber: number;
	title: string;
	parentChapterId: string;
	partOrder: number;
	durationSeconds: number;
	audioSizeBytes: number | null;
	published: boolean;
	audioUrl: string;
	archiveTitle: string;
	archiveDurationSeconds: number;
	archiveAudioSizeBytes: number | null;
}

export interface ChapterVersionOption {
	id: string;
	label: string;
}

/** Initial state of the chapter dialog fields for a new or an existing chapter. */
export function chapterDialogValues(chapter: AdminChapter | null | undefined): ChapterDialogValues {
	return {
		chapterNumber: chapter?.chapterNumber ?? 1,
		title: chapter?.title ?? '',
		parentChapterId: chapter?.parentChapterId ?? '',
		partOrder: chapter?.partOrder ?? (chapter?.parentChapterId ? 2 : 1),
		durationSeconds: chapter?.durationSeconds ?? 0,
		audioSizeBytes: chapter?.audioSizeBytes ?? null,
		published: chapter?.published ?? false,
		audioUrl: chapter?.audioUrl ?? '',
		archiveTitle: chapter?.title ?? '',
		archiveDurationSeconds: chapter?.durationSeconds ?? 0,
		archiveAudioSizeBytes: chapter?.audioSizeBytes ?? null
	};
}

/** Part order follows the parent selection: a part is always at least the second one. */
export function normalizePartOrder(
	parentChapterId: string,
	partOrder: number | string
): number | string {
	if (!parentChapterId) return 1;
	return Number(partOrder) < 2 ? 2 : partOrder;
}

/** Possible parents: only top-level chapters of the same list, never the edited chapter. */
export function buildParentChapterOptions(
	chapters: readonly AdminChapterOption[],
	editingChapterId?: string
): AdminChapterOption[] {
	return chapters.filter((item) => item.id !== editingChapterId && !item.parentChapterId);
}

/** Archive version choices: all named versions plus the legacy 'old' slot. */
export function buildVersionOptions(
	audioVersions: readonly AdminAudioVersion[]
): ChapterVersionOption[] {
	const options = audioVersions
		.filter((version) => version.id !== 'default')
		.map((version) => ({ id: version.id, label: version.label }));
	if (!options.some((option) => option.id === 'old')) {
		options.unshift({ id: 'old', label: adminStrings.chapterOldVersionLabel });
	}
	return options;
}

export function buildVersionLabelMap(
	audioVersions: readonly AdminAudioVersion[]
): Map<string, string> {
	return new Map(audioVersions.map((version) => [version.id, version.label] as const));
}

export function chapterVersionLabel(
	versionId: string,
	versionLabels: ReadonlyMap<string, string>
): string {
	return (
		versionLabels.get(versionId) ??
		(versionId === 'old' ? adminStrings.chapterOldVersionLabel : versionId)
	);
}

/** Human-readable chapter range of an archive track. */
export function chapterRangeLabel(track: AdminArchiveTrack): string {
	return track.chapterStart === track.chapterEnd
		? adminStrings.chapterRangeSinglePrefix + track.chapterStart
		: adminStrings.chapterRangeMultiPrefix + track.chapterStart + '–' + track.chapterEnd;
}

export function formatChapterDate(value: Date | string | null): string {
	if (!value) return '';
	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) return '';
	return date.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Last path segment of a media URL, decoded when possible. */
export function chapterFileName(url: string): string {
	if (!url) return '—';
	try {
		const parsed = new URL(url, 'http://local');
		const name = decodeURIComponent(parsed.pathname.split('/').pop() ?? '');
		return name || url;
	} catch {
		return url;
	}
}

export function isPromoteDisabled(track: AdminArchiveTrack, currentAudioUrl: string): boolean {
	return track.chapterStart !== track.chapterEnd || track.audioUrl === currentAudioUrl;
}

export function promoteTrackTitle(track: AdminArchiveTrack, currentAudioUrl: string): string {
	if (track.chapterStart !== track.chapterEnd) return adminStrings.chapterPromoteDisabledCombined;
	if (track.audioUrl === currentAudioUrl) return adminStrings.chapterPromoteDisabledSame;
	return adminStrings.chapterPromoteTitle;
}

export function buildChapterCanonicalUrl(
	bookId: string,
	volumeId: string,
	chapterId: string,
	origin: string
): string {
	if (!bookId || !volumeId) return '';
	const base = `${origin}/books/${bookId}/${volumeId}`;
	return chapterId ? `${base}?chapter=${encodeURIComponent(chapterId)}` : base;
}

/** Hint under the archive audio picker: file meta or the current-audio fallback. */
export function archiveAudioHint(
	audioUrl: string,
	durationSeconds: number,
	audioSizeBytes: number | null,
	chapterDurationSeconds: number
): string {
	if (audioUrl) {
		return `${chapterFileName(audioUrl)} · ${formatDuration(durationSeconds)}${
			audioSizeBytes ? ' · ' + formatBytes(audioSizeBytes) : ''
		}`;
	}
	return `${adminStrings.chapterArchiveUseCurrentHintPrefix}${formatDuration(chapterDurationSeconds)})`;
}
