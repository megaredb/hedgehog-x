export type TelegramMirror = 'primary' | 'ru';

export interface TelegramButtonSettings {
	primaryEnabled: boolean;
	ruEnabled: boolean;
	primaryOpenText: string;
	ruOpenText: string;
	primaryListenText: string;
	ruListenText: string;
}

export interface TelegramInlineButton {
	text: string;
	url: string;
}

export type TelegramInlineKeyboard = TelegramInlineButton[][];

export interface TelegramButtonOrigins {
	primary: string | null;
	ru: string | null;
}

export const TELEGRAM_BUTTON_TEXT_MAX_LENGTH = 64;

export const DEFAULT_TELEGRAM_BUTTON_SETTINGS: TelegramButtonSettings = {
	primaryEnabled: true,
	ruEnabled: true,
	primaryOpenText: '🌐 Открыть уведомление',
	ruOpenText: '🇷🇺 Открыть уведомление',
	primaryListenText: '🎧 Слушать',
	ruListenText: '🇷🇺🎧 Слушать'
};

const TEXT_SETTING_KEYS = [
	'primaryOpenText',
	'ruOpenText',
	'primaryListenText',
	'ruListenText'
] as const satisfies ReadonlyArray<keyof TelegramButtonSettings>;

function cleanButtonText(value: string): string {
	return value.replace(/\s+/g, ' ').trim();
}

function textSetting(value: unknown, fallback: string): string {
	if (typeof value !== 'string') return fallback;
	const cleaned = cleanButtonText(value).slice(0, TELEGRAM_BUTTON_TEXT_MAX_LENGTH);
	return cleaned || fallback;
}

/** Reads the stored JSON defensively; missing/invalid fields fall back to defaults. */
export function normalizeTelegramButtonSettings(value: unknown): TelegramButtonSettings {
	const row =
		value && typeof value === 'object' && !Array.isArray(value)
			? (value as Record<string, unknown>)
			: {};
	return {
		primaryEnabled: typeof row.primaryEnabled === 'boolean' ? row.primaryEnabled : true,
		ruEnabled: typeof row.ruEnabled === 'boolean' ? row.ruEnabled : true,
		primaryOpenText: textSetting(
			row.primaryOpenText,
			DEFAULT_TELEGRAM_BUTTON_SETTINGS.primaryOpenText
		),
		ruOpenText: textSetting(row.ruOpenText, DEFAULT_TELEGRAM_BUTTON_SETTINGS.ruOpenText),
		primaryListenText: textSetting(
			row.primaryListenText,
			DEFAULT_TELEGRAM_BUTTON_SETTINGS.primaryListenText
		),
		ruListenText: textSetting(row.ruListenText, DEFAULT_TELEGRAM_BUTTON_SETTINGS.ruListenText)
	};
}

export type TelegramButtonSettingsValidation =
	{ ok: true; settings: TelegramButtonSettings } | { ok: false; error: string };

/** Strict validation for admin form input (does not silently replace invalid fields). */
export function validateTelegramButtonSettings(value: unknown): TelegramButtonSettingsValidation {
	if (!value || typeof value !== 'object' || Array.isArray(value)) {
		return { ok: false, error: 'Некорректные настройки кнопок' };
	}
	const row = value as Record<string, unknown>;
	if (typeof row.primaryEnabled !== 'boolean' || typeof row.ruEnabled !== 'boolean') {
		return { ok: false, error: 'Некорректный выбор зеркал для кнопок' };
	}
	const settings: TelegramButtonSettings = {
		primaryEnabled: row.primaryEnabled,
		ruEnabled: row.ruEnabled,
		primaryOpenText: '',
		ruOpenText: '',
		primaryListenText: '',
		ruListenText: ''
	};
	for (const key of TEXT_SETTING_KEYS) {
		const raw = row[key];
		if (typeof raw !== 'string') return { ok: false, error: 'Заполните все подписи кнопок' };
		const cleaned = cleanButtonText(raw);
		if (!cleaned) return { ok: false, error: 'Заполните все подписи кнопок' };
		if (Array.from(cleaned).length > TELEGRAM_BUTTON_TEXT_MAX_LENGTH) {
			return { ok: false, error: 'Подпись кнопки не должна превышать 64 символа' };
		}
		settings[key] = cleaned;
	}
	return { ok: true, settings };
}

function originHost(value: string | null): string | null {
	if (!value) return null;
	try {
		return new URL(value).host.toLowerCase();
	} catch {
		return null;
	}
}

function buttonUrl(href: string, origin: string | null, internalHosts: Set<string>): string | null {
	if (!origin) return null;
	const value = href.trim();
	if (!value) return null;
	if (value.startsWith('/') && !value.startsWith('//')) return origin + value;
	if (/^tg:/i.test(value)) return value;
	if (/^https?:\/\//i.test(value)) {
		try {
			const url = new URL(value);
			if (internalHosts.has(url.host.toLowerCase())) {
				return origin + url.pathname + url.search + url.hash;
			}
			return value;
		} catch {
			return null;
		}
	}
	return null;
}

/**
 * Builds snapshot rows for Telegram's `reply_markup.inline_keyboard`.
 * Every notification gets an open row for each enabled mirror; new-chapter
 * notifications also get a listen row using a `?ch=` link that starts playback.
 */
export function buildTelegramButtonRows(input: {
	kind: string;
	href: string | null | undefined;
	listenHref?: string | null;
	origins: TelegramButtonOrigins;
	settings?: TelegramButtonSettings | null;
}): TelegramInlineKeyboard {
	const settings = normalizeTelegramButtonSettings(input.settings);
	const hosts = new Set<string>();
	for (const origin of [input.origins.primary, input.origins.ru]) {
		const host = originHost(origin);
		if (host) hosts.add(host);
	}
	const rows: TelegramInlineKeyboard = [];
	const openHref = input.href?.trim() || '/notifications';
	const openRow: TelegramInlineButton[] = [];
	if (settings.primaryEnabled) {
		const url = buttonUrl(openHref, input.origins.primary, hosts);
		if (url) openRow.push({ text: settings.primaryOpenText, url });
	}
	if (settings.ruEnabled) {
		const url = buttonUrl(openHref, input.origins.ru, hosts);
		if (url) openRow.push({ text: settings.ruOpenText, url });
	}
	if (openRow.length > 0) rows.push(openRow);

	if (input.kind === 'new_chapter' && input.listenHref) {
		const listenRow: TelegramInlineButton[] = [];
		if (settings.primaryEnabled) {
			const url = buttonUrl(input.listenHref, input.origins.primary, hosts);
			if (url) listenRow.push({ text: settings.primaryListenText, url });
		}
		if (settings.ruEnabled) {
			const url = buttonUrl(input.listenHref, input.origins.ru, hosts);
			if (url) listenRow.push({ text: settings.ruListenText, url });
		}
		if (listenRow.length > 0) rows.push(listenRow);
	}
	return rows;
}
