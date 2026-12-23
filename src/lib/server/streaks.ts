import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	dailyListeningStats,
	listeningHistory,
	listeningSessions,
	userVisitDays
} from '$lib/server/db/schema';
import { createLogger } from '$lib/shared/lib/logger';
import {
	calculateStreak,
	moscowDateKey,
	type StreakSummary
} from '$lib/entities/listening/streaks';

const log = createLogger('App');

/** Process-local guard so repeat navigations within one day skip the idempotent upsert. */
const recordedVisitDays = new Map<string, string>();
const RECORDED_VISIT_DAYS_LIMIT = 5_000;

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

/** Loads the user's site-visit and chapter-listening streaks. */
export async function loadUserStreaks(
	userId: string,
	now: Date = new Date()
): Promise<UserStreaks> {
	const [visitRows, dailyRows, sessionRows, historyRows] = await Promise.all([
		db
			.select({ date: userVisitDays.date })
			.from(userVisitDays)
			.where(eq(userVisitDays.userId, userId)),
		db
			.selectDistinct({ date: dailyListeningStats.date })
			.from(dailyListeningStats)
			.where(eq(dailyListeningStats.userId, userId)),
		db
			.selectDistinct({ startedAt: listeningSessions.startedAt })
			.from(listeningSessions)
			.where(eq(listeningSessions.userId, userId)),
		db
			.select({ startedAt: listeningHistory.startedAt, endedAt: listeningHistory.endedAt })
			.from(listeningHistory)
			.where(eq(listeningHistory.userId, userId))
	]);
	// Daily stats are the canonical aggregate, but older/offline listens can be
	// present only in the raw session/history tables. Union both sources so the
	// historical listening streak does not lose those days after a feature deploy.
	const listeningDates = new Set(dailyRows.map((row) => row.date));
	for (const row of sessionRows) listeningDates.add(moscowDateKey(row.startedAt));
	for (const row of historyRows) {
		listeningDates.add(moscowDateKey(row.startedAt));
		listeningDates.add(moscowDateKey(row.endedAt));
	}
	const today = moscowDateKey(now);
	return {
		visits: calculateStreak(
			visitRows.map((row) => row.date),
			today
		),
		listening: calculateStreak(listeningDates, today)
	};
}
