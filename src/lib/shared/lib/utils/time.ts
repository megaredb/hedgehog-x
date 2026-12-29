const MOSCOW_OFFSET_MS = 3 * 60 * 60 * 1000;

/** Parses a datetime-local value as Moscow wall time (UTC+3, no DST). */
export function parseMoscowLocalDateTime(value: string): Date | null {
	const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
	if (!match) return null;
	const [, year, month, day, hour, minute, second = '0'] = match;
	const date = new Date(
		Date.UTC(
			Number(year),
			Number(month) - 1,
			Number(day),
			Number(hour) - 3,
			Number(minute),
			Number(second)
		)
	);
	if (Number.isNaN(date.getTime())) return null;
	const normalized = new Date(date.getTime() + MOSCOW_OFFSET_MS).toISOString().slice(0, 19);
	const expected = `${year}-${month}-${day}T${hour}:${minute}:${second.padStart(2, '0')}`;
	return normalized === expected ? date : null;
}

/** Formats a date as a Moscow datetime-local value (YYYY-MM-DDTHH:mm). */
export function formatMoscowLocalDateTimeInput(value: Date | string): string {
	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) return '';
	return new Date(date.getTime() + MOSCOW_OFFSET_MS).toISOString().slice(0, 16);
}

/** Formats a date for admin display in Moscow time. */
export function formatMoscowDateTime(value: Date | string | number | null | undefined): string {
	if (!value) return '—';
	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) return '—';
	return new Intl.DateTimeFormat('ru-RU', {
		day: '2-digit',
		month: '2-digit',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
		timeZone: 'Europe/Moscow'
	}).format(date);
}

/** Formats a date for display in Moscow time with a long month name (no trailing «г.»). */
export function formatMoscowDateLong(value: Date | string | number | null | undefined): string {
	if (!value) return '—';
	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) return '—';
	return new Intl.DateTimeFormat('ru-RU', {
		day: 'numeric',
		month: 'long',
		year: 'numeric',
		timeZone: 'Europe/Moscow'
	})
		.format(date)
		.replace(/\s*г\.$/, '');
}

/** Formats a date as YYYY-MM-DDTHH:mm in the user's local timezone (or explicit timeZone). */
export function formatLocalDateTimeInput(value: Date | string, timeZone?: string): string {
	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) return '';
	if (timeZone) {
		const parts = new Intl.DateTimeFormat('en-GB', {
			timeZone,
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			hourCycle: 'h23'
		}).formatToParts(date);
		const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
		const hour = get('hour') === '24' ? '00' : get('hour');
		return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
	}
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Converts a local YYYY-MM-DDTHH:mm input value into a UTC ISO string using local TZ rules. */
export function localDateTimeInputToIso(value: string): string {
	const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
	if (!match) return '';
	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const hour = Number(match[4]);
	const minute = Number(match[5]);
	const second = Number(match[6] ?? '0');
	if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
		return '';
	}
	const date = new Date(year, month - 1, day, hour, minute, second, 0);
	if (
		Number.isNaN(date.getTime()) ||
		date.getFullYear() !== year ||
		date.getMonth() !== month - 1 ||
		date.getDate() !== day
	) {
		return '';
	}
	return date.toISOString();
}

/** Parses a strict ISO 8601 datetime string with an explicit Z or ±HH:MM offset. */
export function parseIsoDateTime(value: string): Date | null {
	const trimmed = value.trim();
	const match =
		/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|([+-])(\d{2}):(\d{2}))$/.exec(
			trimmed
		);
	if (!match) return null;
	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const hour = Number(match[4]);
	const minute = Number(match[5]);
	const second = Number(match[6] ?? '0');
	if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
		return null;
	}
	const utcCheck = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
	if (
		utcCheck.getUTCFullYear() !== year ||
		utcCheck.getUTCMonth() !== month - 1 ||
		utcCheck.getUTCDate() !== day
	) {
		return null;
	}
	if (match[8] !== 'Z') {
		const offH = Number(match[10]);
		const offM = Number(match[11]);
		if (offH > 23 || offM > 59) return null;
	}
	const date = new Date(trimmed);
	return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Parses a broadcast start timestamp submitted from a form: prefers the
 * browser-resolved UTC ISO hidden input, falling back to Moscow wall time only
 * when no ISO value is present (e.g. without JS).
 */
export function parseBroadcastStartDateTime(
	localValue: string,
	isoValue?: string | null
): Date | null {
	if (isoValue?.trim()) {
		return parseIsoDateTime(isoValue);
	}
	return parseIsoDateTime(localValue) ?? parseMoscowLocalDateTime(localValue);
}

/** Formats a date in the user's local timezone (or explicit timeZone for SSR). */
export function formatLocalDateTime(
	value: Date | string | null,
	options?: { style?: 'numeric' | 'long'; timeZone?: string }
): string {
	if (!value) return '—';
	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) return '—';
	const formatOptions: Intl.DateTimeFormatOptions =
		options?.style === 'long'
			? { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }
			: {
					day: '2-digit',
					month: '2-digit',
					year: 'numeric',
					hour: '2-digit',
					minute: '2-digit'
				};
	if (options?.timeZone) {
		formatOptions.timeZone = options.timeZone;
	}
	return new Intl.DateTimeFormat('ru-RU', formatOptions).format(date);
}

/** Formats a UTC offset in minutes as `UTC`, `UTC+3`, `UTC+5:30`, `UTC-5`, etc. */
export function formatUtcOffsetLabel(offsetMinutes: number): string {
	if (!Number.isFinite(offsetMinutes)) return 'UTC';
	const rounded = Math.trunc(offsetMinutes);
	if (rounded === 0) return 'UTC';
	const sign = rounded > 0 ? '+' : '-';
	const abs = Math.abs(rounded);
	const hours = Math.floor(abs / 60);
	const minutes = abs % 60;
	return minutes === 0
		? `UTC${sign}${hours}`
		: `UTC${sign}${hours}:${String(minutes).padStart(2, '0')}`;
}

/** Returns the browser's UTC offset label for the given date/input value. */
export function getLocalTimeZoneLabel(value?: Date | string | null): string {
	let date: Date | null = null;
	if (value instanceof Date) {
		date = Number.isNaN(value.getTime()) ? null : value;
	} else if (typeof value === 'string' && value.trim()) {
		const iso = localDateTimeInputToIso(value);
		const parsed = iso ? new Date(iso) : new Date(value);
		date = Number.isNaN(parsed.getTime()) ? null : parsed;
	}
	const ref = date ?? new Date();
	return formatUtcOffsetLabel(-ref.getTimezoneOffset());
}

/** Formats seconds as m:ss, or h:mm:ss when the duration is at least one hour. */
export function formatDuration(seconds: number): string {
	if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
	const total = Math.floor(seconds);
	const hours = Math.floor(total / 3600);
	const minutes = Math.floor((total % 3600) / 60);
	const secs = total % 60;
	if (hours > 0) {
		return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
	}
	return `${minutes}:${String(secs).padStart(2, '0')}`;
}

/** Parses `h:mm:ss`, `m:ss`, or plain seconds into non-negative seconds. */
export function parseTimecode(raw: string): number | null {
	const trimmed = raw.trim().replace(',', '.');
	if (!trimmed || trimmed.endsWith(':') || trimmed.endsWith('.')) return null;
	const parts = trimmed.split(':').map((part) => (part === '' ? NaN : Number(part)));
	if (parts.some((part) => !Number.isFinite(part) || part < 0)) return null;
	if (parts.length === 1) return parts[0];
	if (parts.length === 2) return parts[0] * 60 + parts[1];
	if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
	return null;
}

/** Formats a past/recent timestamp in concise Russian relative notation. */
export function formatRelativeTime(value: Date | string | number, now = new Date()): string {
	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) return '—';
	const diffSeconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));
	if (diffSeconds < 45) return 'только что';
	const diffMinutes = Math.floor(diffSeconds / 60);
	if (diffMinutes < 60) return `${diffMinutes} мин назад`;
	const diffHours = Math.floor(diffMinutes / 60);
	if (diffHours < 24) return `${diffHours} ч назад`;
	const diffDays = Math.floor(diffHours / 24);
	if (diffDays < 7) return `${diffDays} дн назад`;
	return new Intl.DateTimeFormat('ru-RU', {
		day: '2-digit',
		month: '2-digit',
		year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric'
	}).format(date);
}
