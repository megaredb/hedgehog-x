import { json } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { listeningSessions, dailyListeningStats, chapters, volumes } from '$lib/server/db/schema';
import { and, eq, inArray, sql } from 'drizzle-orm';
import {
	validateListenSession,
	formatDateKey,
	buildDailyStatId,
	type ValidatedListenSession
} from '$lib/analytics/stats';
import { createLogger } from '$lib/logger';
import { createRateLimiter } from '$lib/server/rate-limit';
import { isTrustedRequest } from '$lib/server/request-origin';
import type { RequestHandler } from './$types';

const log = createLogger('AnalyticsAPI');
const MAX_BATCH = 100;
const RATE_LIMIT = 60;
const RATE_WINDOW_MS = 60_000;
/**
 * A guest has no account to attribute listening to, so one IP could otherwise
 * forge unlimited sessions and inflate public/admin statistics. Each accepted
 * anonymous session costs one token from an hourly per-IP budget.
 */
const ANON_SESSION_LIMIT = 120;
const ANON_SESSION_WINDOW_MS = 60 * 60_000;

const requestLimiter = createRateLimiter(RATE_LIMIT, RATE_WINDOW_MS);
const anonSessionLimiter = createRateLimiter(ANON_SESSION_LIMIT, ANON_SESSION_WINDOW_MS);

export const POST: RequestHandler = async ({ request, locals, getClientAddress, url }) => {
	if (!isTrustedRequest(request, url)) {
		return json({ error: 'Invalid request origin' }, { status: 403 });
	}
	let body: Record<string, unknown>;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid JSON request body' }, { status: 400 });
	}

	const userId = locals.user?.id ?? locals.session?.userId ?? null;
	const ip = (() => {
		try {
			return getClientAddress();
		} catch {
			return 'unknown';
		}
	})();
	const rateKey = userId ? 'user:' + userId : 'ip:' + ip;
	if (!requestLimiter.allow(rateKey)) {
		return json(
			{ error: 'Too many analytics requests' },
			{ status: 429, headers: { 'Retry-After': '60' } }
		);
	}

	let rawSessions: unknown[] = [];
	if (Array.isArray(body?.sessions)) {
		rawSessions = body.sessions;
	} else if (body && typeof body === 'object') {
		rawSessions = [body];
	}

	if (rawSessions.length === 0) {
		return json({ error: 'No listen sessions provided' }, { status: 400 });
	}
	if (rawSessions.length > MAX_BATCH) {
		return json({ error: 'Too many sessions in one batch', max: MAX_BATCH }, { status: 413 });
	}

	const validationErrors: string[] = [];
	const validatedSessions: ValidatedListenSession[] = [];
	for (const raw of rawSessions) {
		const validation = validateListenSession(raw);
		if (!validation.valid || !validation.session) {
			if (validationErrors.length < 5) {
				validationErrors.push(validation.error ?? 'Invalid listen session payload');
			}
			continue;
		}
		validatedSessions.push(validation.session);
	}

	if (!userId && validatedSessions.length > 0) {
		const left = anonSessionLimiter.remaining(rateKey);
		if (left < validatedSessions.length) {
			log.warn('Anonymous analytics budget exhausted', {
				ip,
				requested: validatedSessions.length,
				left
			});
			return json(
				{ error: 'Too many anonymous listen sessions', retryAfterSeconds: 3600 },
				{ status: 429, headers: { 'Retry-After': '3600' } }
			);
		}
		for (let i = 0; i < validatedSessions.length; i++) anonSessionLimiter.allow(rateKey);
	}

	let accepted = 0;
	let rejected = rawSessions.length - validatedSessions.length;
	let recordedSeconds = 0;

	// One lookup for the whole batch instead of a query per session.
	const chapterIds = [...new Set(validatedSessions.map((session) => session.chapterId))];
	const chapterRows = chapterIds.length
		? await db
				.select({
					chapterId: chapters.id,
					volumeId: chapters.volumeId,
					bookId: volumes.bookId
				})
				.from(chapters)
				.leftJoin(volumes, eq(chapters.volumeId, volumes.id))
				.where(and(inArray(chapters.id, chapterIds), eq(chapters.published, true)))
		: [];
	const chapterById = new Map(chapterRows.map((row) => [row.chapterId, row]));

	const sessionRows: (typeof listeningSessions.$inferInsert)[] = [];
	const statRows = new Map<
		string,
		{
			id: string;
			date: string;
			userId: string | null;
			bookId: string;
			chapterId: string;
			versionId: string;
			totalSeconds: number;
			sessionsCount: number;
			updatedAt: Date;
		}
	>();

	for (const session of validatedSessions) {
		const chapterRow = chapterById.get(session.chapterId);
		if (!chapterRow) {
			rejected++;
			if (validationErrors.length < 5) {
				validationErrors.push('Chapter not found: ' + session.chapterId);
			}
			continue;
		}

		// Never trust book/volume ids from an anonymous client: the chapter is
		// authoritative, so a session cannot credit another book's statistics.
		const resolvedVolumeId = chapterRow.volumeId;
		const resolvedBookId = chapterRow.bookId;
		if (!resolvedBookId) {
			rejected++;
			continue;
		}
		sessionRows.push({
			userId,
			bookId: resolvedBookId as string,
			volumeId: resolvedVolumeId,
			chapterId: session.chapterId,
			versionId: session.versionId,
			listenedSeconds: session.listenedSeconds,
			startedAt: session.startedAt,
			createdAt: new Date()
		});

		const dateKey = session.dateKey || formatDateKey(session.startedAt);
		const statId = buildDailyStatId(
			dateKey,
			resolvedBookId,
			session.chapterId,
			userId,
			session.versionId
		);
		const existing = statRows.get(statId);
		if (existing) {
			existing.totalSeconds += session.listenedSeconds;
			existing.sessionsCount += 1;
		} else {
			statRows.set(statId, {
				id: statId,
				date: dateKey,
				userId,
				bookId: resolvedBookId as string,
				chapterId: session.chapterId,
				versionId: session.versionId,
				totalSeconds: session.listenedSeconds,
				sessionsCount: 1,
				updatedAt: new Date()
			});
		}

		accepted++;
		recordedSeconds += session.listenedSeconds;
	}

	if (sessionRows.length > 0) {
		await db.transaction(async (tx) => {
			await tx.insert(listeningSessions).values(sessionRows);
			if (statRows.size > 0) {
				await tx
					.insert(dailyListeningStats)
					.values([...statRows.values()])
					.onConflictDoUpdate({
						target: dailyListeningStats.id,
						set: {
							totalSeconds: sql.raw('daily_listening_stats.total_seconds + excluded.total_seconds'),
							sessionsCount: sql.raw(
								'daily_listening_stats.sessions_count + excluded.sessions_count'
							),
							updatedAt: new Date()
						}
					});
			}
		});
	}

	if (rejected > 0) {
		log.warn('Analytics batch partially rejected: ' + rejected + '/' + rawSessions.length);
	}

	return json({
		success: true,
		received: rawSessions.length,
		accepted,
		rejected,
		recordedSeconds,
		errors: validationErrors
	});
};
