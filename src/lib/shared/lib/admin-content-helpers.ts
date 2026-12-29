import { strings } from '$lib/shared/constants';
import { formatDuration } from '$lib/shared/lib/utils';
import { stripChapterNumberPrefix } from '$lib/shared/lib/utils';

/**
 * Deduplicates and trims candidate media URLs, discarding null/empty values.
 */
export function collectUniqueMediaUrls(values: Array<string | null | undefined>): string[] {
	const seen = new Set<string>();
	for (const value of values) {
		const trimmed = typeof value === 'string' ? value.trim() : '';
		if (trimmed) seen.add(trimmed);
	}
	return [...seen];
}

/**
 * Filters candidate URLs down to those that are no longer referenced anywhere else.
 */
export function filterUnreferencedUrls(
	candidates: Iterable<string>,
	referencedUrls: Iterable<string | null | undefined>
): string[] {
	const referenced = new Set<string>();
	for (const value of referencedUrls) {
		const trimmed = typeof value === 'string' ? value.trim() : '';
		if (trimmed) referenced.add(trimmed);
	}
	const result: string[] = [];
	const seen = new Set<string>();
	for (const candidate of candidates) {
		const trimmed = candidate.trim();
		if (!trimmed || seen.has(trimmed) || referenced.has(trimmed)) continue;
		seen.add(trimmed);
		result.push(trimmed);
	}
	return result;
}

export interface TelegramAnnouncementParams {
	bookTitle?: string | null;
	volumeLabel?: string | null;
	volumeTitle?: string | null;
	chapterNumber: number;
	chapterTitle: string;
	durationSeconds?: number | null;
	chapterUrl?: string | null;
}

/**
 * Formats a ready-to-paste Telegram announcement for a chapter release.
 */
export function buildTelegramAnnouncement(params: TelegramAnnouncementParams): string {
	const lines: string[] = [];
	const book = params.bookTitle?.trim();
	const volumeLabel = params.volumeLabel?.trim();
	const volumeTitle = params.volumeTitle?.trim();
	const chapterTitle = stripChapterNumberPrefix(
		params.chapterTitle.trim() ||
			`${strings.helpers.announcementChapterPrefix}${params.chapterNumber}`,
		params.chapterNumber
	);

	const headerParts: string[] = [];
	if (book) headerParts.push(book);
	if (volumeLabel) {
		headerParts.push(
			volumeTitle && volumeTitle !== volumeLabel ? `${volumeLabel} — ${volumeTitle}` : volumeLabel
		);
	} else if (volumeTitle) {
		headerParts.push(volumeTitle);
	}

	if (headerParts.length > 0) {
		lines.push(`🎧 ${headerParts.join(' · ')}`);
	}
	const chapterLine = `${strings.helpers.announcementNewChapterPrefix}${params.chapterNumber}`;
	lines.push(chapterTitle ? `${chapterLine} — ${chapterTitle}` : chapterLine);

	const duration = Number(params.durationSeconds ?? 0);
	if (Number.isFinite(duration) && duration > 0) {
		lines.push(`${strings.helpers.announcementDurationPrefix}${formatDuration(duration)}`);
	}

	const url = params.chapterUrl?.trim();
	if (url) {
		lines.push('');
		lines.push(`${strings.helpers.announcementListenPrefix}${url}`);
	}

	return lines.join('\n');
}
