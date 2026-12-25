export type DateTimePickerMode = 'date' | 'datetime' | 'time';

export const PICKER_HOURS: readonly number[] = Array.from({ length: 24 }, (_, index) => index);
export const PICKER_MINUTES: readonly number[] = Array.from({ length: 60 }, (_, index) => index);

export interface PickerMonthDay {
	day: number;
	date: Date;
}

export function padPickerPart(value: number): string {
	return String(value).padStart(2, '0');
}

/** Formats a Date as a picker value: YYYY-MM-DD, YYYY-MM-DDTHH:mm, or HH:mm. */
export function formatPickerDateValue(date: Date, mode: DateTimePickerMode): string {
	const time = `${padPickerPart(date.getHours())}:${padPickerPart(date.getMinutes())}`;
	if (mode === 'time') return time;
	const day = `${date.getFullYear()}-${padPickerPart(date.getMonth() + 1)}-${padPickerPart(date.getDate())}`;
	if (mode === 'date') return day;
	return `${day}T${time}`;
}

/** Formats a Date as a local label: DD.MM.YYYY, DD.MM.YYYY, HH:mm, or HH:mm. */
export function formatPickerDateDisplay(date: Date, mode: DateTimePickerMode): string {
	const time = `${padPickerPart(date.getHours())}:${padPickerPart(date.getMinutes())}`;
	if (mode === 'time') return time;
	const day = `${padPickerPart(date.getDate())}.${padPickerPart(date.getMonth() + 1)}.${date.getFullYear()}`;
	if (mode === 'date') return day;
	return `${day}, ${time}`;
}

export function isSamePickerDay(a: Date, b: Date): boolean {
	return (
		a.getFullYear() === b.getFullYear() &&
		a.getMonth() === b.getMonth() &&
		a.getDate() === b.getDate()
	);
}

/** Builds Monday-first month grid cells padded with nulls to full weeks. */
export function buildPickerMonthDays(
	viewYear: number,
	viewMonth: number
): (PickerMonthDay | null)[] {
	const first = new Date(viewYear, viewMonth, 1);
	const offset = (first.getDay() + 6) % 7;
	const count = new Date(viewYear, viewMonth + 1, 0).getDate();
	const cells: (PickerMonthDay | null)[] = [];
	for (let i = 0; i < offset; i++) cells.push(null);
	for (let day = 1; day <= count; day++) {
		cells.push({ day, date: new Date(viewYear, viewMonth, day) });
	}
	while (cells.length % 7 !== 0) cells.push(null);
	return cells;
}

/** Moves the month cursor by a signed amount, rolling over years. */
export function shiftPickerMonth(
	viewYear: number,
	viewMonth: number,
	delta: number
): { year: number; month: number } {
	const next = new Date(viewYear, viewMonth + delta, 1);
	return { year: next.getFullYear(), month: next.getMonth() };
}

/** Returns true when the draft is earlier than the allowed lower bound. */
export function isPickerDraftBeforeMin(
	draft: Date,
	minDate: Date | null,
	mode: DateTimePickerMode
): boolean {
	return Boolean(minDate && normalizePickerDate(draft, mode).getTime() < minDate.getTime());
}

/** Parses a YYYY-MM-DD or YYYY-MM-DDTHH:mm local string into a Date, or null when invalid. */
export function parsePickerDateString(value: string): Date | null {
	const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(value.trim());
	if (!match) return null;
	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const hour = Number(match[4] ?? 0);
	const minute = Number(match[5] ?? 0);
	if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
		return null;
	}
	const date = new Date(year, month - 1, day, hour, minute, 0, 0);
	if (
		Number.isNaN(date.getTime()) ||
		date.getFullYear() !== year ||
		date.getMonth() !== month - 1 ||
		date.getDate() !== day
	) {
		return null;
	}
	return date;
}

/** Parses an HH:mm wall-clock value into a Date anchored to today, or null when invalid. */
export function parsePickerTimeString(value: string): Date | null {
	const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
	if (!match) return null;
	const date = new Date();
	date.setHours(Number(match[1]), Number(match[2]), 0, 0);
	return date;
}

/** Normalizes a Date to the precision of the picker mode (day start or minute start). */
export function normalizePickerDate(date: Date, mode: DateTimePickerMode): Date {
	if (mode === 'date') {
		return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
	}
	return new Date(
		date.getFullYear(),
		date.getMonth(),
		date.getDate(),
		date.getHours(),
		date.getMinutes(),
		0,
		0
	);
}

/** Returns the earliest future slot at picker resolution (next minute or tomorrow). */
export function nextFutureDateTime(nowMs: number, mode: DateTimePickerMode): Date {
	if (mode === 'date') {
		const d = new Date(nowMs);
		return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0);
	}
	const nextMinuteMs = Math.floor(nowMs / 60_000) * 60_000 + 60_000;
	return new Date(nextMinuteMs);
}

/** Resolves the effective lower bound from `disallowPast` and an optional explicit `min`. */
export function resolveMinPickerDate(options: {
	disallowPast?: boolean;
	min?: Date | string | null;
	mode: DateTimePickerMode;
	nowMs?: number;
}): Date | null {
	const bounds: Date[] = [];
	if (options.disallowPast && options.mode !== 'time') {
		if (options.mode === 'date') {
			const now = new Date(options.nowMs ?? Date.now());
			bounds.push(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
		} else {
			bounds.push(nextFutureDateTime(options.nowMs ?? Date.now(), options.mode));
		}
	}
	if (options.min instanceof Date) {
		if (!Number.isNaN(options.min.getTime())) {
			bounds.push(normalizePickerDate(options.min, options.mode));
		}
	} else if (typeof options.min === 'string' && options.min.trim()) {
		const parsed = parsePickerDateString(options.min);
		if (parsed) bounds.push(normalizePickerDate(parsed, options.mode));
	}
	if (bounds.length === 0) return null;
	return bounds.reduce((latest, current) =>
		current.getTime() > latest.getTime() ? current : latest
	);
}

/** Returns true when navigating to the previous calendar month can still yield valid dates. */
export function canMoveToPrevMonth(
	viewYear: number,
	viewMonth: number,
	minDate: Date | null
): boolean {
	if (!minDate) return true;
	return (
		viewYear > minDate.getFullYear() ||
		(viewYear === minDate.getFullYear() && viewMonth > minDate.getMonth())
	);
}

/** Returns true when the given calendar day has no selectable slots >= minDate. */
export function isPickerDayDisabled(
	dayDate: Date,
	minDate: Date | null,
	mode: DateTimePickerMode
): boolean {
	if (!minDate) return false;
	const dayLastSlot =
		mode === 'date'
			? new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), 0, 0, 0, 0)
			: new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), 23, 59, 0, 0);
	return dayLastSlot.getTime() < minDate.getTime();
}

/** Returns true when the given hour on the draft day has no selectable minutes >= minDate. */
export function isPickerHourDisabled(draft: Date, hour: number, minDate: Date | null): boolean {
	if (!minDate) return false;
	const hourLastMinute = new Date(
		draft.getFullYear(),
		draft.getMonth(),
		draft.getDate(),
		hour,
		59,
		0,
		0
	);
	return hourLastMinute.getTime() < minDate.getTime();
}

/** Returns true when the given minute on the draft day and hour is < minDate. */
export function isPickerMinuteDisabled(draft: Date, minute: number, minDate: Date | null): boolean {
	if (!minDate) return false;
	const candidate = new Date(
		draft.getFullYear(),
		draft.getMonth(),
		draft.getDate(),
		draft.getHours(),
		minute,
		0,
		0
	);
	return candidate.getTime() < minDate.getTime();
}

/** Clamps a candidate date up to minDate when it falls earlier than the allowed minimum. */
export function clampPickerDate(
	candidate: Date,
	minDate: Date | null,
	mode: DateTimePickerMode
): Date {
	const normalized = normalizePickerDate(candidate, mode);
	if (minDate && normalized.getTime() < minDate.getTime()) {
		return new Date(minDate.getTime());
	}
	return normalized;
}
