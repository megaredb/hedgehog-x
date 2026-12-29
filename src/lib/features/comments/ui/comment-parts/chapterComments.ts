import { strings } from '$lib/shared/constants';

export const CHAPTER_COMMENTS_STICK_THRESHOLD = 60;

export interface CommentsScrollMetrics {
	scrollHeight: number;
	scrollTop: number;
	clientHeight: number;
}

export function isCommentsNearBottom(
	metrics: CommentsScrollMetrics,
	threshold = CHAPTER_COMMENTS_STICK_THRESHOLD
): boolean {
	return metrics.scrollHeight - metrics.scrollTop - metrics.clientHeight <= threshold;
}

export function chapterCommentsTitle(
	chapter: { chapterNumber: number; title: string } | null | undefined
): string {
	return chapter
		? strings.share.chapterOption(chapter.chapterNumber, chapter.title)
		: strings.comments.chapterCommentsFallback;
}

/**
 * A version-specific post overrides the chapter link. An explicit null hides the
 * discussion; only an omitted override falls back to the chapter's own link.
 */
export function chapterCommentsDiscussionUrl(
	chapter: { telegramPostUrl?: string | null } | null | undefined,
	telegramPostUrl?: string | null
): string | null {
	if (!chapter) return null;
	if (telegramPostUrl === undefined) return chapter.telegramPostUrl ?? null;
	return telegramPostUrl;
}
