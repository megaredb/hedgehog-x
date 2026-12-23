import { createHash } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { anonymousListenQuotas, listeningDailyCredits } from '$lib/server/db/schema';
import { planListenCredit } from '$lib/entities/analytics/listen-credit';

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Hourly budget for anonymous listening heartbeats per guest identity. */
export const ANONYMOUS_LISTEN_QUOTA_LIMIT = 120;
export const ANONYMOUS_LISTEN_QUOTA_WINDOW_MS = 60 * 60_000;

function hashGuest(value: string): string {
	return createHash('sha256').update(value).digest('hex');
}

/** Bounded, privacy-preserving identity for the daily analytics credit budget. */
export function buildListenListenerKey(input: { userId?: string | null; ip: string }): string {
	if (input.userId) return 'user:' + input.userId;
	return 'anon:' + hashGuest('listen-credit|' + input.ip);
}

/** Hashed IP key for the anonymous hourly quota (no raw IP is persisted). */
export function buildAnonymousQuotaKey(ip: string): string {
	return 'anon:' + hashGuest('listen-quota|' + ip);
}

export function anonymousQuotaWindowStart(now: Date, windowMs: number): Date {
	return new Date(Math.floor(now.getTime() / windowMs) * windowMs);
}

function secondsUntilWindowEnd(now: Date, windowStart: Date, windowMs: number): number {
	return Math.max(1, Math.ceil((windowStart.getTime() + windowMs - now.getTime()) / 1000));
}

export interface ReserveAnonymousQuotaInput {
	quotaKey: string;
	count: number;
	now?: Date;
	limit?: number;
	windowMs?: number;
}

export interface ReserveAnonymousQuotaResult {
	ok: boolean;
	retryAfterSeconds: number;
	used?: number;
}

/**
 * Atomically reserves `count` anonymous heartbeat tokens in the current fixed
 * hour window. The single INSERT ... ON CONFLICT DO UPDATE ... WHERE statement
 * serializes concurrent requests on the (quota_key, window_start) row, so
 * multiple processes cannot overspend the same budget (no read-then-write TOCTOU).
 */
export async function reserveAnonymousListenQuota(
	tx: DbTransaction,
	input: ReserveAnonymousQuotaInput
): Promise<ReserveAnonymousQuotaResult> {
	const now = input.now ?? new Date();
	const limit = input.limit ?? ANONYMOUS_LISTEN_QUOTA_LIMIT;
	const windowMs = input.windowMs ?? ANONYMOUS_LISTEN_QUOTA_WINDOW_MS;
	const count = Math.max(0, Math.floor(input.count));
	const windowStart = anonymousQuotaWindowStart(now, windowMs);
	const retryAfterSeconds = secondsUntilWindowEnd(now, windowStart, windowMs);
	if (count === 0) return { ok: true, retryAfterSeconds: 0, used: 0 };
	if (count > limit) return { ok: false, retryAfterSeconds };
	const [row] = await tx
		.insert(anonymousListenQuotas)
		.values({ quotaKey: input.quotaKey, windowStart, used: count, updatedAt: now })
		.onConflictDoUpdate({
			target: [anonymousListenQuotas.quotaKey, anonymousListenQuotas.windowStart],
			set: {
				used: sql`${anonymousListenQuotas.used} + ${count}`,
				updatedAt: now
			},
			setWhere: sql`${anonymousListenQuotas.used} + ${count} <= ${limit}`
		})
		.returning({ used: anonymousListenQuotas.used });
	if (!row) return { ok: false, retryAfterSeconds };
	return { ok: true, retryAfterSeconds: 0, used: row.used };
}

export interface ReserveListeningCreditInput {
	date: string;
	listenerKey: string;
	chapterId: string;
	requestedSeconds: number;
	capSeconds: number;
	now?: Date;
}

/**
 * Reserves capped listening seconds for one listener/chapter/day inside the
 * caller's transaction. The row is created with ON CONFLICT DO NOTHING and then
 * locked FOR UPDATE, so concurrent batches for the same bucket are serialized and
 * can never credit more than `capSeconds`.
 */
export async function reserveListeningDailyCredit(
	tx: DbTransaction,
	input: ReserveListeningCreditInput
): Promise<number> {
	const now = input.now ?? new Date();
	const bucket = and(
		eq(listeningDailyCredits.date, input.date),
		eq(listeningDailyCredits.listenerKey, input.listenerKey),
		eq(listeningDailyCredits.chapterId, input.chapterId)
	);
	await tx
		.insert(listeningDailyCredits)
		.values({
			date: input.date,
			listenerKey: input.listenerKey,
			chapterId: input.chapterId,
			creditedSeconds: 0,
			updatedAt: now
		})
		.onConflictDoNothing();
	const [row] = await tx
		.select({ creditedSeconds: listeningDailyCredits.creditedSeconds })
		.from(listeningDailyCredits)
		.where(bucket)
		.for('update');
	const used = row?.creditedSeconds ?? 0;
	const granted = planListenCredit(used, input.requestedSeconds, input.capSeconds);
	if (granted > 0) {
		await tx
			.update(listeningDailyCredits)
			.set({ creditedSeconds: used + granted, updatedAt: now })
			.where(bucket);
	}
	return granted;
}
