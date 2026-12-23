import type { BroadcastStickerMediaType } from '$lib/entities/broadcast/chat-assets';

export type TelegramStickerFormat = BroadcastStickerMediaType;

export const TELEGRAM_STICKER_MAX_COUNT = 120;
export const TELEGRAM_STICKER_MAX_DIMENSION = 512;
export const TELEGRAM_STICKER_MAX_BYTES: Record<TelegramStickerFormat, number> = {
	webp: 512 * 1024,
	tgs: 64 * 1024,
	webm: 256 * 1024
};

export const TELEGRAM_STICKER_FORMAT_LABELS: Record<TelegramStickerFormat, string> = {
	webp: 'WebP',
	tgs: 'TGS',
	webm: 'WebM'
};

/** Structural subset of a Bot API Sticker used by the import logic. */
export interface TelegramStickerMeta {
	file_id: string;
	file_unique_id: string;
	type?: string;
	width: number;
	height: number;
	is_animated: boolean;
	is_video: boolean;
	emoji?: string;
	file_size?: number;
}

/** Structural subset of a Bot API StickerSet used by the import logic. */
export interface TelegramStickerSetMeta {
	name: string;
	title: string;
	sticker_type: string;
	stickers: TelegramStickerMeta[];
}

export interface TelegramStickerSetSummary {
	name: string;
	title: string;
	stickerType: 'regular';
	count: number;
	formats: Record<TelegramStickerFormat, number>;
	approxBytes: number;
}

export interface TelegramStickerPackPreview extends TelegramStickerSetSummary {
	existingPackId: string | null;
	existingPackTitle: string | null;
}

export type TelegramStickerSetValidation =
	{ ok: true; summary: TelegramStickerSetSummary } | { ok: false; error: string };

export function telegramStickerFormat(
	sticker: Pick<TelegramStickerMeta, 'is_animated' | 'is_video'>
): TelegramStickerFormat | null {
	if (sticker.is_animated && sticker.is_video) return null;
	if (sticker.is_video) return 'webm';
	if (sticker.is_animated) return 'tgs';
	return 'webp';
}

export function validateTelegramStickerSet(
	set: TelegramStickerSetMeta
): TelegramStickerSetValidation {
	if (set.sticker_type === 'custom_emoji') {
		return {
			ok: false,
			error: 'Наборы кастомных emoji не поддерживаются — нужен обычный набор стикеров.'
		};
	}
	if (set.sticker_type === 'mask') {
		return {
			ok: false,
			error: 'Наборы масок не поддерживаются — нужен обычный набор стикеров.'
		};
	}
	if (set.sticker_type !== 'regular') {
		return { ok: false, error: 'Поддерживаются только обычные наборы стикеров Telegram.' };
	}
	if (set.stickers.length === 0) {
		return { ok: false, error: 'В наборе нет стикеров.' };
	}
	if (set.stickers.length > TELEGRAM_STICKER_MAX_COUNT) {
		return {
			ok: false,
			error: `В наборе ${set.stickers.length} стикеров — поддерживается не более ${TELEGRAM_STICKER_MAX_COUNT}.`
		};
	}

	const formats: Record<TelegramStickerFormat, number> = { webp: 0, tgs: 0, webm: 0 };
	let approxBytes = 0;
	const seen = new Set<string>();
	for (const [index, sticker] of set.stickers.entries()) {
		const number = index + 1;
		if (!sticker.file_id || !sticker.file_unique_id) {
			return { ok: false, error: `У стикера №${number} нет идентификатора Telegram.` };
		}
		if (seen.has(sticker.file_unique_id)) {
			return { ok: false, error: `Стикер №${number} повторяется в наборе.` };
		}
		seen.add(sticker.file_unique_id);
		const format = telegramStickerFormat(sticker);
		if (!format) {
			return { ok: false, error: `У стикера №${number} некорректный формат.` };
		}
		if (
			!Number.isFinite(sticker.width) ||
			!Number.isFinite(sticker.height) ||
			sticker.width <= 0 ||
			sticker.height <= 0 ||
			sticker.width > TELEGRAM_STICKER_MAX_DIMENSION ||
			sticker.height > TELEGRAM_STICKER_MAX_DIMENSION
		) {
			return { ok: false, error: `Стикер №${number} превышает допустимый размер 512×512.` };
		}
		const maxBytes = TELEGRAM_STICKER_MAX_BYTES[format];
		if (sticker.file_size != null && sticker.file_size > maxBytes) {
			return {
				ok: false,
				error: `Стикер №${number} больше допустимых ${Math.round(maxBytes / 1024)} КБ для ${TELEGRAM_STICKER_FORMAT_LABELS[format]}.`
			};
		}
		formats[format] += 1;
		approxBytes += Math.max(0, sticker.file_size ?? 0);
	}

	return {
		ok: true,
		summary: {
			name: set.name,
			title: set.title,
			stickerType: 'regular',
			count: set.stickers.length,
			formats,
			approxBytes
		}
	};
}

const STICKER_SET_NAME_RE = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const STICKER_LINK_HOSTS = new Set(['t.me', 'www.t.me', 'telegram.me', 'www.telegram.me']);
const SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;

export type TelegramStickerLinkResult = { ok: true; name: string } | { ok: false; error: string };

const STICKER_LINK_FORMAT_ERROR = 'Нужна ссылка вида https://t.me/addstickers/<name>.';

function validStickerSetName(name: string): boolean {
	return STICKER_SET_NAME_RE.test(name) && !name.includes('__');
}

/** Parse a public sticker-set link without ever fetching the supplied URL. */
export function parseTelegramStickerLink(input: string): TelegramStickerLinkResult {
	const raw = input.trim();
	if (!raw) return { ok: false, error: 'Вставьте ссылку на набор стикеров Telegram.' };

	if (!raw.includes('/') && !raw.includes('.') && !SCHEME_RE.test(raw)) {
		if (validStickerSetName(raw)) return { ok: true, name: raw };
		return { ok: false, error: 'Имя набора в ссылке некорректно.' };
	}

	let url: URL;
	try {
		const candidate = SCHEME_RE.test(raw) ? raw : `https://${raw}`;
		url = new URL(candidate);
	} catch {
		return { ok: false, error: STICKER_LINK_FORMAT_ERROR };
	}
	if (
		(url.protocol !== 'https:' && url.protocol !== 'http:') ||
		url.username ||
		url.password ||
		url.port ||
		!STICKER_LINK_HOSTS.has(url.hostname.toLowerCase())
	) {
		return { ok: false, error: STICKER_LINK_FORMAT_ERROR };
	}

	const segments = url.pathname.split('/').filter(Boolean);
	if (segments[0]?.toLowerCase() === 'addemoji') {
		return {
			ok: false,
			error: 'Наборы кастомных emoji не поддерживаются — нужна ссылка на обычный набор стикеров.'
		};
	}
	if (segments.length !== 2 || segments[0]?.toLowerCase() !== 'addstickers') {
		return { ok: false, error: STICKER_LINK_FORMAT_ERROR };
	}

	let name: string;
	try {
		name = decodeURIComponent(segments[1] ?? '');
	} catch {
		return { ok: false, error: 'Имя набора в ссылке некорректно.' };
	}
	if (!validStickerSetName(name)) {
		return { ok: false, error: 'Имя набора в ссылке некорректно.' };
	}
	return { ok: true, name };
}

export function detectTelegramStickerFormat(buffer: Uint8Array): TelegramStickerFormat | null {
	if (
		buffer.length >= 12 &&
		String.fromCharCode(...buffer.subarray(0, 4)) === 'RIFF' &&
		String.fromCharCode(...buffer.subarray(8, 12)) === 'WEBP'
	) {
		return 'webp';
	}
	if (buffer.length >= 2 && buffer[0] === 0x1f && buffer[1] === 0x8b) return 'tgs';
	if (
		buffer.length >= 4 &&
		buffer[0] === 0x1a &&
		buffer[1] === 0x45 &&
		buffer[2] === 0xdf &&
		buffer[3] === 0xa3
	) {
		return 'webm';
	}
	return null;
}

export type TelegramStickerFileValidation = { ok: true } | { ok: false; error: string };

export function validateTelegramStickerFile(
	format: TelegramStickerFormat,
	buffer: Uint8Array
): TelegramStickerFileValidation {
	if (buffer.length === 0) return { ok: false, error: 'Файл стикера пустой.' };
	const maxBytes = TELEGRAM_STICKER_MAX_BYTES[format];
	if (buffer.length > maxBytes) {
		return {
			ok: false,
			error: `Файл стикера больше допустимых ${Math.round(maxBytes / 1024)} КБ для ${TELEGRAM_STICKER_FORMAT_LABELS[format]}.`
		};
	}
	if (detectTelegramStickerFormat(buffer) !== format) {
		return { ok: false, error: 'Содержимое файла не соответствует формату стикера.' };
	}
	return { ok: true };
}

export interface TelegramStickerSyncRow {
	id: string;
	fileUniqueId: string | null;
	removed: boolean;
}

export interface TelegramStickerSyncPlan {
	incomingUniqueIds: string[];
	newUniqueIds: string[];
	presentIds: string[];
	restoredIds: string[];
	unchangedIds: string[];
	missingIds: string[];
}

/** Compare the stored Telegram stickers with a fresh getStickerSet result. */
export function planTelegramStickerSync(
	rows: readonly TelegramStickerSyncRow[],
	incoming: readonly string[]
): TelegramStickerSyncPlan {
	const incomingUniqueIds = [...new Set(incoming.map((id) => id.trim()).filter(Boolean))];
	const incomingSet = new Set(incomingUniqueIds);
	const byUniqueId = new Map<string, TelegramStickerSyncRow>();
	for (const row of rows) {
		if (row.fileUniqueId) byUniqueId.set(row.fileUniqueId, row);
	}

	const presentIds: string[] = [];
	const restoredIds: string[] = [];
	const unchangedIds: string[] = [];
	for (const uniqueId of incomingUniqueIds) {
		const row = byUniqueId.get(uniqueId);
		if (!row) continue;
		presentIds.push(row.id);
		if (row.removed) restoredIds.push(row.id);
		else unchangedIds.push(row.id);
	}

	const missingIds = rows
		.filter((row) => row.fileUniqueId && !incomingSet.has(row.fileUniqueId) && !row.removed)
		.map((row) => row.id);
	const newUniqueIds = incomingUniqueIds.filter((id) => !byUniqueId.has(id));

	return { incomingUniqueIds, newUniqueIds, presentIds, restoredIds, unchangedIds, missingIds };
}
