import { gunzipSync } from 'node:zlib';
import {
	TELEGRAM_STICKER_MAX_BYTES,
	validateTelegramStickerFile,
	type TelegramStickerFileValidation,
	type TelegramStickerFormat
} from '$lib/entities/broadcast/telegram-stickers';

export const MAX_TGS_DECOMPRESSED_BYTES = 4 * 1024 * 1024;

/** Validate the downloaded bytes, including a bounded TGS decompression check. */
export function validateTelegramStickerPayload(
	format: TelegramStickerFormat,
	buffer: Buffer
): TelegramStickerFileValidation {
	const basic = validateTelegramStickerFile(format, buffer);
	if (!basic.ok || format !== 'tgs') return basic;

	let inflated: Buffer;
	try {
		inflated = gunzipSync(buffer, {
			maxOutputLength: MAX_TGS_DECOMPRESSED_BYTES
		});
	} catch {
		return { ok: false, error: 'TGS-стикер повреждён или слишком большой после распаковки.' };
	}
	if (inflated.length === 0 || inflated.length > MAX_TGS_DECOMPRESSED_BYTES) {
		return { ok: false, error: 'TGS-стикер слишком большой после распаковки.' };
	}
	try {
		const data: unknown = JSON.parse(inflated.toString('utf8'));
		if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('not an object');
	} catch {
		return { ok: false, error: 'TGS-стикер не содержит корректный Lottie JSON.' };
	}
	return { ok: true };
}

export function telegramStickerSizeLimit(format: TelegramStickerFormat): number {
	return TELEGRAM_STICKER_MAX_BYTES[format];
}
