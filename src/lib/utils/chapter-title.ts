/**
 * Strips a leading "Глава N" prefix from a chapter title so push/Telegram
 * notifications do not repeat the chapter number.
 *
 * Returns the remaining title (possibly empty when the title was only the
 * prefix) or the trimmed original when there is no matching prefix.
 */
export function stripChapterNumberPrefix(title: string, chapterNumber?: number | null): string {
	const trimmed = title.trim();
	if (!trimmed) return '';
	const match = /^глава\s+(\d+)(?:\s*[.:—–-]\s*|\s+|$)/i.exec(trimmed);
	if (!match) return trimmed;
	if (chapterNumber != null && Number(match[1]) !== chapterNumber) return trimmed;
	return trimmed.slice(match[0].length).trim();
}
