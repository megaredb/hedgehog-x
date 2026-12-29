export interface DriveChapterSuggestion {
	chapterNumber: number | null;
	title: string;
}

export function isDriveAudioFile(file: { name: string; mimeType: string }): boolean {
	return file.mimeType.toLowerCase() === 'audio/mpeg' && /\.mp3$/i.test(file.name);
}

function cleanupTitle(raw: string): string {
	return raw
		.replace(/^(?:Повелитель|Реинкарнация безработного)\.\s*Том\s+\d+\.\s*/i, '')
		.replace(/^Реинкарнация безработного\.\s*Бонусные истории\.\s*(?:Том\s+\d+\.\s*)?/i, '')
		.replace(/^Дополнительные истории\.\s*(?:Том\s+\d+\.\s*)?/i, '')
		.replace(/^Сказание древнего дракона\.\s*/i, '')
		.replace(/^Тёмная звезда\.\s*/i, '')
		.trim();
}

/**
 * Suggests a chapter number from the leading ordinal (or «Глава N» for files
 * without one) and a cleaned title. The admin can edit both before import.
 */
export function suggestDriveChapter(fileName: string): DriveChapterSuggestion {
	const base = fileName.replace(/\.[^./\\]+$/, '').trim() || fileName.trim();
	let remainder = base;
	let chapterNumber: number | null = null;
	const leading = /^(\d+)\s*\.\s*(.*)$/.exec(base);
	if (leading) {
		const parsed = Number.parseInt(leading[1], 10);
		if (Number.isSafeInteger(parsed) && parsed >= 0) chapterNumber = parsed;
		remainder = leading[2].trim();
	}
	if (chapterNumber === null) {
		const glava = /(?:^|[.\s])Глава\s+(\d+)\b/i.exec(base);
		if (glava) {
			const parsed = Number.parseInt(glava[1], 10);
			if (Number.isSafeInteger(parsed) && parsed >= 0) chapterNumber = parsed;
		}
	}
	const title = (cleanupTitle(remainder) || base).slice(0, 255).trim();
	return { chapterNumber, title };
}
