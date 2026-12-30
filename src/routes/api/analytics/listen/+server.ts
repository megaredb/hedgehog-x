import { json } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import {
	listeningSessions,
	dailyListeningStats,
	listeningHeatmapBuckets,
	chapters,
	chapterAudioVersions,
	volumes
} from '$lib/server/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import {
	validateListenSession,
	formatDateKey,
	buildDailyStatId,
	buildListeningSessionKey,
	type ValidatedListenSession
} from '$lib/entities/analytics';
import { computeDailyListenCreditCap, listenCreditScale } from '$lib/entities/analytics';
import { createLogger } from '$lib/shared/lib/logger';
import { createRateLimiter } from '$lib/server/rate-limit';
import { isTrustedRequest } from '$lib/server/request-origin';
import {
	addListeningSegmentToBucketWeights,
	MOST_REPLAYED_BUCKET_COUNT
} from '$lib/entities/analytics';
import {
	ANONYMOUS_LISTEN_QUOTA_LIMIT,
	buildAnonymousQuotaKey,
	buildListenListenerKey,
	reserveAnonymousListenQuota,
	reserveListeningDailyCredit
} from '$lib/server/analytics/listen-quota';
import {
	captureLeaderboardRankSnapshot,
	notifyLeaderboardRankChanges
} from '$lib/server/leaderboard-rank-notifications';
import type { RequestHandler } from './$types';

const log = createLogger('AnalyticsAPI');
const MAX_BATCH = 100;
const RATE_LIMIT = 60;
const RATE_WINDOW_MS = 60_000;

const requestLimiter = createRateLimiter(RATE_LIMIT, RATE_WINDOW_MS);

interface SessionGroup {
	key: string;
	bookId: string;
	volumeId: string | null;
	chapterId: string;
	versionId: string;
	startedAt: Date;
	dateKey: string;
	listenedSeconds: number;
	segments: ValidatedListenSession['segments'];
}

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
	// Cap the daily credit by the longest known narration of the chapter so a
	// listener cannot switch to a shorter version to get a bigger total budget.
	const maxDurationByChapter = new Map<string, number>();
	for (const row of chapterRows) {
		const duration = Number(row.durationSeconds);
		if (Number.isFinite(duration) && duration > 0) {
			maxDurationByChapter.set(row.chapterId, duration);
		}
	}
	for (const row of versionRows) {
		const duration = Number(row.durationSeconds);
		if (!Number.isFinite(duration) || duration <= 0) continue;
		if (duration > (maxDurationByChapter.get(row.chapterId) ?? 0)) {
			maxDurationByChapter.set(row.chapterId, duration);
		}
	}

	// A heartbeat chunk is not a new listening session. The client keeps the
	// original startedAt for the whole continuous listen; merge chunks by that
	// logical session key so tab/app switches and 30s pings do not inflate
	// sessionsCount or the "Последние сессии" list.
	const sessionGroups = new Map<string, SessionGroup>();

	for (const session of validatedSessions) {
		const chapterRow = chapterById.get(session.chapterId);
		if (!chapterRow) {
			rejected++;
			if (validationErrors.length < 5) {
				validationErrors.push('Chapter not found: ' + session.chapterId);
			}
			continue;
		}

		// Never trust book/volume ids from a client: the chapter is authoritative,
		// so a session cannot credit another book's statistics.
		const resolvedVolumeId = chapterRow.volumeId;
		const resolvedBookId = chapterRow.bookId;
		if (!resolvedBookId) {
			rejected++;
			continue;
		}

		const versionKey = session.chapterId + '::' + session.versionId;
		if (session.versionId !== 'default' && !durationByVersion.has(versionKey)) {
			rejected++;
			if (validationErrors.length < 5) {
				validationErrors.push('Unknown audio version: ' + session.versionId);
			}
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
				key: sessionKey,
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
	}

	if (sessionGroups.size > 0) {
		const now = new Date();
		const listenerKey = buildListenListenerKey({ userId, ip });
		const leaderboardRanksBefore = userId
			? await captureLeaderboardRankSnapshot(now).catch((error) => {
					log.warn('Leaderboard rank snapshot failed', error);
					return null;
				})
			: null;
		const quotaRetryAfterSeconds = await db.transaction(async (tx) => {
			if (!userId) {
				const quota = await reserveAnonymousListenQuota(tx, {
					quotaKey: buildAnonymousQuotaKey(ip),
					count: accepted,
					now
				});
				if (!quota.ok) return quota.retryAfterSeconds;
			}

			const planned: Array<{ group: SessionGroup; granted: number }> = [];
			// Lock credit buckets in a stable order so concurrent multi-chapter
			// batches cannot deadlock by acquiring the same rows in reverse order.
			const orderedGroups = [...sessionGroups.values()].sort((a, b) =>
				a.key < b.key ? -1 : a.key > b.key ? 1 : 0
			);
			for (const group of orderedGroups) {
				const cap = computeDailyListenCreditCap(maxDurationByChapter.get(group.chapterId));
				const granted = await reserveListeningDailyCredit(tx, {
					date: group.dateKey,
					listenerKey,
					chapterId: group.chapterId,
					requestedSeconds: group.listenedSeconds,
					capSeconds: cap,
					now
				});
				if (granted > 0) {
					planned.push({ group, granted });
					recordedSeconds += granted;
				}
			}
			if (planned.length === 0) return null;

			const insertedRows = await tx
				.insert(listeningSessions)
				.values(
					planned.map(({ group, granted }) => ({
						userId,
						bookId: group.bookId,
						volumeId: group.volumeId,
						chapterId: group.chapterId,
						versionId: group.versionId,
						listenedSeconds: granted,
						hasHeatmapData: group.segments.length > 0,
						startedAt: group.startedAt,
						createdAt: now
					}))
				)
				.onConflictDoUpdate({
					target: [
						listeningSessions.userId,
						listeningSessions.chapterId,
						listeningSessions.versionId,
						listeningSessions.startedAt
					],
					set: {
						listenedSeconds: sql`${listeningSessions.listenedSeconds} + excluded.listened_seconds`,
						hasHeatmapData: sql`${listeningSessions.hasHeatmapData} OR excluded.has_heatmap_data`
					}
				})
				.returning({
					userId: listeningSessions.userId,
					chapterId: listeningSessions.chapterId,
					versionId: listeningSessions.versionId,
					startedAt: listeningSessions.startedAt,
					inserted: sql<boolean>`(xmax = 0)`
				});
			const insertedByKey = new Map(
				insertedRows.map((row) => [buildListeningSessionKey(row), row.inserted] as const)
			);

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
			const bucketRowMap = new Map<
				string,
				{ chapterId: string; versionId: string; bucket: number; weight: number }
			>();
			for (const { group, granted } of planned) {
				const inserted = insertedByKey.get(group.key) ?? false;
				const statId = buildDailyStatId(
					group.dateKey,
					group.bookId,
					group.chapterId,
					userId,
					group.versionId
				);
				const existingStat = statRows.get(statId);
				if (existingStat) {
					existingStat.totalSeconds += granted;
					if (inserted) existingStat.sessionsCount += 1;
				} else {
					statRows.set(statId, {
						id: statId,
						date: group.dateKey,
						userId,
						bookId: group.bookId,
						chapterId: group.chapterId,
						versionId: group.versionId,
						totalSeconds: granted,
						sessionsCount: inserted ? 1 : 0,
						updatedAt: now
					});
				}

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
				// Over-cap chunks must not pump the heatmap either: scale the segment
				// contribution by the share of the chunk that was actually credited.
				const scale = listenCreditScale(granted, group.listenedSeconds);
				if (!(scale > 0)) continue;
				for (let bucket = 0; bucket < MOST_REPLAYED_BUCKET_COUNT; bucket++) {
					const weight = weights[bucket] * scale;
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
							updatedAt: now
						}
					});
			}
			if (bucketRowMap.size > 0) {
				const bucketRows = [...bucketRowMap.values()];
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
								updatedAt: now
							}
						});
				}
			}
			return null;
		});

		if (quotaRetryAfterSeconds !== null) {
			log.warn('Anonymous analytics budget exhausted', {
				ip,
				requested: accepted,
				limit: ANONYMOUS_LISTEN_QUOTA_LIMIT
			});
			return json(
				{ error: 'Too many anonymous listen sessions', retryAfterSeconds: quotaRetryAfterSeconds },
				{ status: 429, headers: { 'Retry-After': String(quotaRetryAfterSeconds) } }
			);
		}
		if (leaderboardRanksBefore && recordedSeconds > 0) {
			await notifyLeaderboardRankChanges(leaderboardRanksBefore, now);
		}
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
