import { json } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import {
	listeningSessions,
	dailyListeningStats,
	listeningHeatmapBuckets,
	chapters,
	chapterAudioVersions,
	volumes
} from '$lib/server/db/schema';
import { and, eq, inArray, sql } from 'drizzle-orm';
import {
	validateListenSession,
	formatDateKey,
	buildDailyStatId,
	buildListeningSessionKey,
	type ValidatedListenSession
} from '$lib/analytics/stats';
import { createLogger } from '$lib/logger';
import { createRateLimiter } from '$lib/server/rate-limit';
import { isTrustedRequest } from '$lib/server/request-origin';
import {
	addListeningSegmentToBucketWeights,
	MOST_REPLAYED_BUCKET_COUNT
} from '$lib/analytics/most-replayed';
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
					bookId: volumes.bookId,
					durationSeconds: chapters.durationSeconds
				})
				.from(chapters)
				.leftJoin(volumes, eq(chapters.volumeId, volumes.id))
				.where(
					and(
						inArray(chapters.id, chapterIds),
						eq(chapters.published, true),
						eq(volumes.published, true)
					)
				)
		: [];
	const chapterById = new Map(chapterRows.map((row) => [row.chapterId, row]));
	const versionRows = chapterIds.length
		? await db
				.select({
					chapterId: chapterAudioVersions.chapterId,
					versionId: chapterAudioVersions.versionId,
					durationSeconds: chapterAudioVersions.durationSeconds
				})
				.from(chapterAudioVersions)
				.where(inArray(chapterAudioVersions.chapterId, chapterIds))
		: [];
	const durationByVersion = new Map(
		versionRows.map(
			(row) => [row.chapterId + '::' + row.versionId, Number(row.durationSeconds)] as const
		)
	);

	// A heartbeat chunk is not a new listening session. The client keeps the
	// original startedAt for the whole continuous listen; merge chunks by that
	// logical session key so tab/app switches and 30s pings do not inflate
	// sessionsCount or the "Последние сессии" list.
	const startedAtValues = [
		...new Map(
			validatedSessions.map((session) => [session.startedAt.getTime(), session.startedAt])
		).values()
	];
	const existingSessionRows =
		chapterIds.length > 0 && startedAtValues.length > 0
			? await db
					.select({
						id: listeningSessions.id,
						userId: listeningSessions.userId,
						chapterId: listeningSessions.chapterId,
						versionId: listeningSessions.versionId,
						startedAt: listeningSessions.startedAt
					})
					.from(listeningSessions)
					.where(
						and(
							inArray(listeningSessions.chapterId, chapterIds),
							inArray(listeningSessions.startedAt, startedAtValues)
						)
					)
			: [];
	const existingBySessionKey = new Map(
		existingSessionRows.map((row) => [buildListeningSessionKey(row), row.id] as const)
	);

	const sessionGroups = new Map<
		string,
		{
			existingId: string | null;
			bookId: string;
			volumeId: string | null;
			chapterId: string;
			versionId: string;
			startedAt: Date;
			dateKey: string;
			listenedSeconds: number;
			segments: ValidatedListenSession['segments'];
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

		const sessionKey = buildListeningSessionKey({
			userId,
			chapterId: session.chapterId,
			versionId: session.versionId,
			startedAt: session.startedAt
		});
		const group = sessionGroups.get(sessionKey);
		if (group) {
			group.listenedSeconds += session.listenedSeconds;
			if (session.segments.length > 0) group.segments.push(...session.segments);
		} else {
			sessionGroups.set(sessionKey, {
				existingId: existingBySessionKey.get(sessionKey) ?? null,
				bookId: resolvedBookId,
				volumeId: resolvedVolumeId,
				chapterId: session.chapterId,
				versionId: session.versionId,
				startedAt: session.startedAt,
				dateKey: session.dateKey || formatDateKey(session.startedAt),
				listenedSeconds: session.listenedSeconds,
				segments: [...session.segments]
			});
		}

		accepted++;
		recordedSeconds += session.listenedSeconds;
	}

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
	for (const group of sessionGroups.values()) {
		if (!group.existingId) {
			sessionRows.push({
				userId,
				bookId: group.bookId,
				volumeId: group.volumeId,
				chapterId: group.chapterId,
				versionId: group.versionId,
				listenedSeconds: group.listenedSeconds,
				hasHeatmapData: group.segments.length > 0,
				startedAt: group.startedAt,
				createdAt: new Date()
			});
		}

		const statId = buildDailyStatId(
			group.dateKey,
			group.bookId,
			group.chapterId,
			userId,
			group.versionId
		);
		const existingStat = statRows.get(statId);
		if (existingStat) {
			existingStat.totalSeconds += group.listenedSeconds;
			if (!group.existingId) existingStat.sessionsCount += 1;
		} else {
			statRows.set(statId, {
				id: statId,
				date: group.dateKey,
				userId,
				bookId: group.bookId,
				chapterId: group.chapterId,
				versionId: group.versionId,
				totalSeconds: group.listenedSeconds,
				sessionsCount: group.existingId ? 0 : 1,
				updatedAt: new Date()
			});
		}
	}

	const bucketRowMap = new Map<
		string,
		{ chapterId: string; versionId: string; bucket: number; weight: number }
	>();
	for (const group of sessionGroups.values()) {
		if (group.segments.length === 0) continue;
		const versionDuration = durationByVersion.get(group.chapterId + '::' + group.versionId);
		const duration =
			versionDuration && versionDuration > 0
				? versionDuration
				: Number(chapterById.get(group.chapterId)?.durationSeconds ?? 0);
		if (!(duration > 0)) continue;
		const weights = Array.from({ length: MOST_REPLAYED_BUCKET_COUNT }, () => 0);
		let added = false;
		for (const segment of group.segments) {
			added = addListeningSegmentToBucketWeights(weights, duration, segment) || added;
		}
		if (!added) continue;
		for (let bucket = 0; bucket < MOST_REPLAYED_BUCKET_COUNT; bucket++) {
			const weight = weights[bucket];
			if (!(weight > 0)) continue;
			const key = group.chapterId + '::' + group.versionId + '::' + bucket;
			const existing = bucketRowMap.get(key);
			if (existing) existing.weight += weight;
			else
				bucketRowMap.set(key, {
					chapterId: group.chapterId,
					versionId: group.versionId,
					bucket,
					weight
				});
		}
	}
	const bucketRows = [...bucketRowMap.values()];

	if (sessionGroups.size > 0) {
		await db.transaction(async (tx) => {
			for (const group of sessionGroups.values()) {
				if (group.existingId) {
					await tx
						.update(listeningSessions)
						.set({
							listenedSeconds: sql`${listeningSessions.listenedSeconds} + ${group.listenedSeconds}`,
							...(group.segments.length > 0 ? { hasHeatmapData: true } : {})
						})
						.where(eq(listeningSessions.id, group.existingId));
				}
			}
			if (sessionRows.length > 0) await tx.insert(listeningSessions).values(sessionRows);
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
			if (bucketRows.length > 0) {
				for (let i = 0; i < bucketRows.length; i += 500) {
					await tx
						.insert(listeningHeatmapBuckets)
						.values(bucketRows.slice(i, i + 500))
						.onConflictDoUpdate({
							target: [
								listeningHeatmapBuckets.chapterId,
								listeningHeatmapBuckets.versionId,
								listeningHeatmapBuckets.bucket
							],
							set: {
								weight: sql`${listeningHeatmapBuckets.weight} + excluded.weight`,
								updatedAt: new Date()
							}
						});
				}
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
