export type ShareScope = 'volume' | 'chapter';

export interface ShareChapterLike {
	id: string;
	title: string;
	chapterNumber: number;
}

export interface ShareVolumeLike {
	id: string;
	title: string;
	volumeNumber?: number | null;
	displayLabel?: string | null;
	coverUrl?: string | null;
	blurhash?: string | null;
	description?: string | null;
	bookId?: string;
}

/** "1:30" (minutes:seconds) or plain seconds; anything unparsable becomes 0. */
export function parseShareTimeInput(input: string): number {
	const parts = input.trim().split(':');
	if (parts.length === 2) {
		const mins = parseInt(parts[0], 10) || 0;
		const secs = parseInt(parts[1], 10) || 0;
		return Math.max(0, mins * 60 + secs);
	}
	const rawSecs = parseInt(input, 10);
	return isNaN(rawSecs) ? 0 : Math.max(0, rawSecs);
}

/** The current chapter is the default scope; the volume is the fallback. */
export function resolveShareScope(
	chapters: readonly ShareChapterLike[],
	currentChapterId: string | null | undefined,
	userScope: ShareScope | null
): ShareScope {
	if (userScope) return userScope;
	return currentChapterId && chapters.some((chapter) => chapter.id === currentChapterId)
		? 'chapter'
		: 'volume';
}

export function resolveShareChapterId(
	chapters: readonly ShareChapterLike[],
	currentChapterId: string | null | undefined,
	userSelectedChapterId: string | null
): string {
	if (userSelectedChapterId) return userSelectedChapterId;
	if (currentChapterId && chapters.some((chapter) => chapter.id === currentChapterId)) {
		return currentChapterId;
	}
	return chapters[0]?.id || '';
}

export function resolveShareChapter<T extends ShareChapterLike>(
	chapters: readonly T[],
	selectedChapterId: string
): T | null {
	return chapters.find((chapter) => chapter.id === selectedChapterId) || chapters[0] || null;
}

export function normalizeShareSeconds(currentTime: number | null | undefined): number {
	return Math.max(0, Math.floor(currentTime || 0));
}

/**
 * The checkbox follows the default scope until the user explicitly toggles it:
 * a chapter opened at a known position starts with the timestamp included.
 */
export function resolveShareIncludeTimestamp(
	defaultScope: ShareScope,
	defaultSeconds: number,
	userIncludeTimestamp: boolean | null
): boolean {
	return userIncludeTimestamp ?? (defaultScope === 'chapter' && defaultSeconds > 0);
}
