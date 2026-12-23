import strings from '$lib/constants/strings';
import { decimalHours } from '$lib/utils/format';
import { normalizeListenSegments, type ListeningSegment } from './most-replayed';

/**
 * Analytics math, date utilities, and validation helpers.
 */

export interface RawListenSession {
	chapterId: string;
	versionId?: string | null;
	bookId?: string | null;
	volumeId?: string | null;
	listenedSeconds: number;
	startedAt?: string | Date | null;
	dateKey?: string | null;
	segments?: ListeningSegment[];
}

export interface ValidatedListenSession {
	chapterId: string;
	versionId: string;
	bookId?: string | null;
	volumeId?: string | null;
	listenedSeconds: number;
	startedAt: Date;
	dateKey: string;
	segments: ListeningSegment[];
}

/**
 * Returns 'YYYY-MM-DD' formatted date string in UTC.
 */
export function formatDateKey(dateInput: Date | string | number = new Date()): string {
	const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
	if (isNaN(d.getTime())) {
		return new Date().toISOString().slice(0, 10);
	}
	return d.toISOString().slice(0, 10);
}

/** Local calendar date, used by the UI to avoid the UTC midnight shift. */
export function formatLocalDateKey(dateInput: Date | string | number = new Date()): string {
	const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
	if (isNaN(d.getTime())) return formatDateKey();
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Short stable hash for composite IDs (FNV-1a, base36). */
function hashPart(value: string): string {
	let hash = 0x811c9dc5;
	for (let i = 0; i < value.length; i++) {
		hash ^= value.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193);
	}
	return (hash >>> 0).toString(36).padStart(7, '0');
}

const MAX_VERSION_ID_LENGTH = 64;

function normalizeVersionId(versionId: string | null | undefined): string {
	if (typeof versionId !== 'string') return 'default';
	const trimmed = versionId.trim();
	if (!trimmed) return 'default';
	return trimmed.slice(0, MAX_VERSION_ID_LENGTH);
}

/**
 * Builds a deterministic primary key for daily_listening_stats.
 * Preserves the legacy 4-part format for the default audio version so existing
 * production rows do not collide on the unique tuple after migration 0011,
 * and uses the 5-part format for alternative versions.
 */
export function buildDailyStatId(
	date: string,
	bookId: string | null | undefined,
	chapterId: string | null | undefined,
	userId: string | null | undefined,
	versionId: string | null | undefined = 'default'
): string {
	const safeDate = date || formatDateKey();
	const normalizedVersion = normalizeVersionId(versionId);
	const bookHash = hashPart(bookId || 'nobook');
	const chapterHash = hashPart(chapterId || 'nochapter');
	const userHash = hashPart(userId || 'anon');
	if (normalizedVersion === 'default') {
		return `${safeDate}_${bookHash}_${chapterHash}_${userHash}`;
	}
	return `${safeDate}_${bookHash}_${chapterHash}_${hashPart(normalizedVersion)}_${userHash}`;
}

/**
 * Validates a listening heartbeat payload.
 * Constraints:
 * - chapterId must be a non-empty string.
 * - listenedSeconds must be an integer between 1 and 300 (maximum 5 minutes per ping).
 */
export function validateListenSession(input: unknown): {
	valid: boolean;
	session?: ValidatedListenSession;
	error?: string;
} {
	if (!input || typeof input !== 'object') {
		return { valid: false, error: 'Session must be a valid JSON object' };
	}

	const data = input as Partial<RawListenSession>;

	if (!data.chapterId || typeof data.chapterId !== 'string' || data.chapterId.trim().length === 0) {
		return { valid: false, error: 'Missing or invalid chapterId' };
	}

	const seconds = Number(data.listenedSeconds);
	if (!Number.isFinite(seconds) || !Number.isInteger(seconds) || seconds < 1 || seconds > 300) {
		return {
			valid: false,
			error: 'Invalid listenedSeconds: must be an integer between 1 and 300 seconds'
		};
	}

	let startedAt = new Date();
	if (data.startedAt) {
		const parsed = new Date(data.startedAt);
		if (isNaN(parsed.getTime())) {
			return { valid: false, error: 'Invalid startedAt' };
		}
		startedAt = parsed;
	}

	const now = Date.now();
	const startedMs = startedAt.getTime();
	const maxAgeMs = 30 * 24 * 60 * 60 * 1000;
	if (startedMs < now - maxAgeMs || startedMs > now + 5 * 60 * 1000) {
		return { valid: false, error: 'startedAt is outside the accepted time window' };
	}

	let dateKey = formatDateKey(startedAt);
	if (typeof data.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.dateKey)) {
		const parsedKeyMs = Date.parse(`${data.dateKey}T12:00:00Z`);
		const oneDayMs = 36 * 60 * 60 * 1000;
		if (Number.isFinite(parsedKeyMs) && Math.abs(parsedKeyMs - startedMs) <= oneDayMs) {
			dateKey = data.dateKey;
		}
	}

	let versionId = 'default';
	if (data.versionId !== undefined && data.versionId !== null) {
		if (typeof data.versionId !== 'string') {
			return { valid: false, error: 'Invalid versionId' };
		}
		const trimmedVersionId = data.versionId.trim();
		if (trimmedVersionId.length > MAX_VERSION_ID_LENGTH) {
			return {
				valid: false,
				error: `Invalid versionId: must be at most ${MAX_VERSION_ID_LENGTH} characters`
			};
		}
		if (trimmedVersionId.length > 0) {
			versionId = trimmedVersionId;
		}
	}

	return {
		valid: true,
		session: {
			chapterId: data.chapterId.trim(),
			versionId,
			bookId: typeof data.bookId === 'string' ? data.bookId.trim() : null,
			volumeId: typeof data.volumeId === 'string' ? data.volumeId.trim() : null,
			listenedSeconds: seconds,
			startedAt,
			dateKey,
			segments: normalizeListenSegments(data.segments)
		}
	};
}

/** Logical continuous-listening session shared by its 30s heartbeat chunks. */
export function buildListeningSessionKey(session: {
	userId?: string | null;
	chapterId: string;
	versionId: string;
	startedAt: Date | string;
}): string {
	const startedAt = new Date(session.startedAt).getTime();
	return `${session.userId ?? 'guest'}|${session.chapterId}|${session.versionId}|${startedAt}`;
}

/**
 * Converts total seconds into structured hours, minutes, and localized string.
 */
export function formatListeningDuration(totalSeconds: number): {
	hours: number;
	minutes: number;
	formatted: string;
} {
	const safeSeconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
	const hours = Math.floor(safeSeconds / 3600);
	const minutes = Math.floor((safeSeconds % 3600) / 60);

	if (hours === 0 && minutes === 0) {
		return {
			hours: 0,
			minutes: 0,
			formatted: `${safeSeconds} ${strings.helpers.statsSecUnit}`
		};
	}

	if (hours === 0) {
		return {
			hours: 0,
			minutes,
			formatted: `${minutes} ${strings.helpers.statsMinUnit}`
		};
	}

	if (minutes === 0) {
		return {
			hours,
			minutes: 0,
			formatted: `${hours} ${strings.helpers.statsHourUnit}`
		};
	}

	return {
		hours,
		minutes,
		formatted: `${hours} ${strings.helpers.statsHourUnit} ${minutes} ${strings.helpers.statsMinUnit}`
	};
}

/**
 * Aggregates daily listening stats into summary metrics.
 */
export function calculateSummaryMetrics(
	items: Array<{
		totalSeconds: number;
		sessionsCount: number;
		userId?: string | null;
	}>
): {
	totalSeconds: number;
	totalHours: number;
	totalSessions: number;
	uniqueListeners: number;
	formattedTotalTime: string;
} {
	let totalSeconds = 0;
	let totalSessions = 0;
	const uniqueUserIds = new Set<string>();

	for (const item of items) {
		totalSeconds += Number(item.totalSeconds) || 0;
		totalSessions += Number(item.sessionsCount) || 0;
		if (item.userId) {
			uniqueUserIds.add(item.userId);
		}
	}

	const hoursFloat = decimalHours(totalSeconds);
	const formatted = formatListeningDuration(totalSeconds).formatted;

	return {
		totalSeconds,
		totalHours: hoursFloat,
		totalSessions,
		uniqueListeners: uniqueUserIds.size,
		formattedTotalTime: formatted
	};
}

export interface DailyBreakdownPoint {
	date: string;
	totalSeconds: number;
	sessionsCount: number;
	hours: number;
	minutes: number;
}

/**
 * Pads daily listening rows into a continuous calendar series of `days` entries,
 * filling inactive dates with zero seconds and zero sessions.
 * Returns an empty array when no data exists at all so empty states remain accurate.
 */
export function padDailyBreakdown(
	rows: Array<{ date: string; totalSeconds: number; sessionsCount: number }>,
	days = 30,
	referenceDate: Date = new Date()
): DailyBreakdownPoint[] {
	if (rows.length === 0) return [];
	const safeDays = Math.max(1, Math.min(365, Math.floor(days)));

	const byDate = new Map<string, { totalSeconds: number; sessionsCount: number }>();
	let maxRowDate = '';
	for (const row of rows) {
		if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) continue;
		const prev = byDate.get(row.date);
		const secs = Math.max(0, Number(row.totalSeconds) || 0);
		const sessions = Math.max(0, Number(row.sessionsCount) || 0);
		byDate.set(row.date, {
			totalSeconds: (prev?.totalSeconds ?? 0) + secs,
			sessionsCount: (prev?.sessionsCount ?? 0) + sessions
		});
		if (row.date > maxRowDate) maxRowDate = row.date;
	}
	if (byDate.size === 0) return [];

	const refKey = formatDateKey(referenceDate);
	const endKey = maxRowDate > refKey ? maxRowDate : refKey;
	const endDate = new Date(`${endKey}T00:00:00Z`);

	const result: DailyBreakdownPoint[] = [];
	for (let offset = safeDays - 1; offset >= 0; offset--) {
		const d = new Date(endDate.getTime() - offset * 86_400_000);
		const key = formatDateKey(d);
		const item = byDate.get(key);
		const secs = item?.totalSeconds ?? 0;
		result.push({
			date: key,
			totalSeconds: secs,
			sessionsCount: item?.sessionsCount ?? 0,
			hours: decimalHours(secs),
			minutes: Math.round(secs / 60)
		});
	}
	return result;
}
