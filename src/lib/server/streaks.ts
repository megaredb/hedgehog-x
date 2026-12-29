import { eq, inArray, isNotNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	dailyListeningStats,
	listeningHistory,
	listeningSessions,
	userVisitDays
} from '$lib/server/db';
import { createLogger } from '$lib/shared/lib/logger';
import { calculateStreak, moscowDateKey, type StreakSummary } from '$lib/entities/listening';

const log = createLogger('App');

/** Process-local guard so repeat navigations within one day skip the idempotent upsert. */
const recordedVisitDays = new Map<string, string>();
const RECORDED_VISIT_DAYS_LIMIT = 5_000;
/** Safety cap for the all-users activity queries behind the streak leaderboard. */
const MAX_LISTENING_ACTIVITY_DATE_ROWS = 50_000;

export interface UserStreaks {
	visits: StreakSummary;
	listening: StreakSummary;
}

/**
 * Records the authenticated user's Moscow calendar day of visiting the site.
 * Idempotent: the composite primary key (user_id, date) keeps one row per day.
 * Never throws so a visit write cannot break page rendering.
 */
export async function recordUserVisitDay(userId: string, now: Date = new Date()): Promise<void> {
	const date = moscowDateKey(now);
	if (recordedVisitDays.get(userId) === date) return;
	try {
		await db.insert(userVisitDays).values({ userId, date }).onConflictDoNothing();
	} catch (error) {
		log.warn('Failed to record user visit day', error);
		return;
	}
	if (recordedVisitDays.size >= RECORDED_VISIT_DAYS_LIMIT && !recordedVisitDays.has(userId)) {
		for (const [key, value] of recordedVisitDays) {
			if (value !== date) recordedVisitDays.delete(key);
		}
		if (recordedVisitDays.size >= RECORDED_VISIT_DAYS_LIMIT) recordedVisitDays.clear();
	}
	recordedVisitDays.set(userId, date);
}

/**
 * Loads listening streak summaries for the given users. Without ids it loads
 * the dates for every user (the streak leaderboard); that query is capped.
 */
export async function loadListeningStreaksForUsers(
	userIds?: readonly string[],
	now: Date = new Date(),
	sinceDate?: string
): Promise<Map<string, StreakSummary>> {
	const ids = userIds ? Array.from(new Set(userIds.filter(Boolean))) : null;
	if (ids && ids.length === 0) return new Map();

	const dailyWhere = ids
		? inArray(dailyListeningStats.userId, ids)
		: isNotNull(dailyListeningStats.userId);
	const sessionWhere = ids
		? inArray(listeningSessions.userId, ids)
		: isNotNull(listeningSessions.userId);
	const historyWhere = ids
		? inArray(listeningHistory.userId, ids)
		: isNotNull(listeningHistory.userId);

	const dailyQuery = db
		.selectDistinct({ userId: dailyListeningStats.userId, date: dailyListeningStats.date })
		.from(dailyListeningStats)
		.where(dailyWhere)
		.limit(MAX_LISTENING_ACTIVITY_DATE_ROWS);
	const sessionQuery = db
		.selectDistinct({ userId: listeningSessions.userId, startedAt: listeningSessions.startedAt })
		.from(listeningSessions)
		.where(sessionWhere)
		.limit(MAX_LISTENING_ACTIVITY_DATE_ROWS);
	const historyQuery = db
		.select({
			userId: listeningHistory.userId,
			startedAt: listeningHistory.startedAt,
			endedAt: listeningHistory.endedAt
		})
		.from(listeningHistory)
		.where(historyWhere)
		.limit(MAX_LISTENING_ACTIVITY_DATE_ROWS);
	const [dailyRows, sessionRows, historyRows] = await Promise.all([
		dailyQuery,
		sessionQuery,
		historyQuery
	]);
	// Daily stats are the canonical aggregate, but older/offline listens can be
	// present only in the raw session/history tables. Union both sources so the
	// historical listening streak does not lose those days after a feature deploy.
	const datesByUser = new Map<string, Set<string>>();
	const addDate = (userId: string | null, date: string) => {
		if (!userId) return;
		let dates = datesByUser.get(userId);
		if (!dates) {
			dates = new Set();
			datesByUser.set(userId, dates);
		}
		dates.add(date);
	};
	const dateAllowed = (date: string) => !sinceDate || date >= sinceDate;
	for (const row of dailyRows) if (dateAllowed(row.date)) addDate(row.userId, row.date);
	for (const row of sessionRows) {
		const date = moscowDateKey(row.startedAt);
		if (dateAllowed(date)) addDate(row.userId, date);
	}
	for (const row of historyRows) {
		const startedDate = moscowDateKey(row.startedAt);
		const endedDate = moscowDateKey(row.endedAt);
		if (dateAllowed(startedDate)) addDate(row.userId, startedDate);
		if (dateAllowed(endedDate)) addDate(row.userId, endedDate);
	}

	const today = moscowDateKey(now);
	const summaries = new Map<string, StreakSummary>();
	for (const [userId, dates] of datesByUser) {
		summaries.set(userId, calculateStreak(dates, today));
	}
	return summaries;
}

/** Loads the user's site-visit and chapter-listening streaks. */
export async function loadUserStreaks(
	userId: string,
	now: Date = new Date()
): Promise<UserStreaks> {
	const [visitRows, listeningSummaries] = await Promise.all([
		db
			.select({ date: userVisitDays.date })
			.from(userVisitDays)
			.where(eq(userVisitDays.userId, userId)),
		loadListeningStreaksForUsers([userId], now)
	]);
	const today = moscowDateKey(now);
	return {
		visits: calculateStreak(
			visitRows.map((row) => row.date),
			today
		),
		listening: listeningSummaries.get(userId) ?? calculateStreak([], today)
	};
}
