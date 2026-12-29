import {
	TELEGRAM_STICKER_FORMAT_LABELS,
	type TelegramStickerFormat,
	type TelegramStickerPackPreview
} from '$lib/entities/broadcast';

export interface TelegramStickerFormatRow {
	format: TelegramStickerFormat;
	count: number;
	label: string;
}

export function telegramImportFormatRows(
	preview: Pick<TelegramStickerPackPreview, 'formats'> | null
): TelegramStickerFormatRow[] {
	if (!preview) return [];
	return (Object.entries(preview.formats) as [TelegramStickerFormat, number][])
		.filter(([, count]) => count > 0)
		.map(([format, count]) => ({
			format,
			count,
			label: TELEGRAM_STICKER_FORMAT_LABELS[format]
		}));
}

/** Approximate pack size as shown in the Telegram import preview. */
export function formatTelegramImportBytes(bytes: number): string {
	if (!bytes) return 'размер уточняется';
	if (bytes < 1024) return `${bytes} Б`;
	if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
	return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} МБ`;
}

export function resolveTelegramImportTitle(
	preview: Pick<TelegramStickerPackPreview, 'title' | 'existingPackTitle'>,
	title: string
): string {
	return preview.existingPackTitle ?? (title.trim() || preview.title);
}
