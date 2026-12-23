/**
 * Pure streak calculation for user activity calendars (YYYY-MM-DD keys).
 * SSR/SW-safe: no browser globals or Svelte imports.
 */

export interface StreakSummary {
	current: number;
	max: number;
	maxPeriodStart: string | null;
	maxPeriodEnd: string | null;
}

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;
const MOSCOW_OFFSET_MS = 3 * 60 * 60 * 1000;

export function isValidDateKey(value: string): boolean {
	const match = DATE_KEY_RE.exec(value);
	if (!match) return false;
	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const date = new Date(Date.UTC(year, month - 1, day));
	return (
		date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
	);
}

function dateKeyToMs(dateKey: string): number {
	const match = DATE_KEY_RE.exec(dateKey);
	if (!match) return NaN;
	return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** Calendar day key in Moscow time (UTC+3, fixed offset). */
export function moscowDateKey(now: Date = new Date()): string {
	const timestamp = now.getTime();
	if (!Number.isFinite(timestamp)) return new Date().toISOString().slice(0, 10);
	return new Date(timestamp + MOSCOW_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Calculates the current and longest consecutive-day streaks from activity dates.
 * `current` stays alive when the latest active day is today or yesterday.
 * For ties the latest longest period is reported.
 */
export function calculateStreak(dates: Iterable<string>, today: string): StreakSummary {
	const todayKey = isValidDateKey(today) ? today : moscowDateKey();
	const unique = [...new Set(dates)].filter(isValidDateKey).sort();
	const summary: StreakSummary = {
		current: 0,
		max: 0,
		maxPeriodStart: null,
		maxPeriodEnd: null
	};
	if (unique.length === 0) return summary;

	const todayMs = dateKeyToMs(todayKey);
	let runStart = unique[0];
	let runEnd = unique[0];
	let runLength = 1;

	const finishRun = () => {
		if (runLength >= summary.max) {
			summary.max = runLength;
			summary.maxPeriodStart = runStart;
			summary.maxPeriodEnd = runEnd;
		}
		if (dateKeyToMs(runEnd) >= todayMs - DAY_MS) {
			summary.current = runLength;
		}
	};

	for (let i = 1; i < unique.length; i += 1) {
		const date = unique[i];
		if (dateKeyToMs(date) - dateKeyToMs(runEnd) === DAY_MS) {
			runEnd = date;
			runLength += 1;
		} else {
			finishRun();
			runStart = date;
			runEnd = date;
			runLength = 1;
		}
	}
	finishRun();
	return summary;
}

/** Formats a YYYY-MM-DD key as DD.MM.YYYY for Russian UI. */
export function formatStreakDate(dateKey: string | null | undefined): string {
	if (!dateKey) return '—';
	const match = DATE_KEY_RE.exec(dateKey);
	if (!match || !isValidDateKey(dateKey)) return '—';
	return `${match[3]}.${match[2]}.${match[1]}`;
}

/** Formats the inclusive period of the longest streak. */
export function formatStreakPeriod(
	start: string | null | undefined,
	end: string | null | undefined
): string {
	if (!start || !end) return '—';
	return start === end
		? formatStreakDate(start)
		: `${formatStreakDate(start)} — ${formatStreakDate(end)}`;
}
