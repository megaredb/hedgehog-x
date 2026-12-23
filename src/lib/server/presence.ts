import { and, eq, gt, isNotNull, isNull, lte, sql } from 'drizzle-orm';
import {
	PRESENCE_TTL_MS,
	type PresenceSummary,
	type PresenceTrack,
	type PresenceUserState
} from '$lib/shared/lib/presence';
import { db } from '$lib/server/db';
import { presenceEntries } from '$lib/server/db/schema';
import {
	collectRegisteredPresence,
	normalizePresenceClientId,
	normalizePresenceTrack,
	PRESENCE_MAX_ANONYMOUS_ID_LENGTH,
	PRESENCE_MAX_ENTRIES,
	presenceKeyOf,
	summarizePresenceEntries,
	type PresenceSnapshotEntry
} from '$lib/server/presence-core';

export interface PresenceTouchInput {
	userId?: string | null;
	anonymousId?: string | null;
	clientId?: string | null;
	track?: PresenceTrack | null;
	now?: number;
}

let touchCounter = 0;

function cutoffDate(now: number): Date {
	return new Date(now - PRESENCE_TTL_MS);
}

function toSnapshotEntry(row: {
	userId: string | null;
	anonymousId: string | null;
	lastSeenAt: Date;
	track: PresenceTrack | null;
}): PresenceSnapshotEntry {
	return {
		userId: row.userId,
		anonymousId: row.anonymousId,
		lastSeenAt: row.lastSeenAt.getTime(),
		track: row.track
	};
}

/**
 * Records a page/player heartbeat in PostgreSQL. Registered users come from
 * the session (`locals.user`), never from the request body. Anonymous visitors
 * are keyed by the server-issued cookie. A user with several tabs has several
 * rows, while summaries count the person once.
 */
export async function touchPresence(input: PresenceTouchInput): Promise<void> {
	const now = input.now ?? Date.now();
	const userId = input.userId?.trim() || null;
	const anonymousId = input.anonymousId?.trim().slice(0, PRESENCE_MAX_ANONYMOUS_ID_LENGTH) || null;
	if (!userId && !anonymousId) return;
	const clientId = normalizePresenceClientId(input.clientId);
	const key = presenceKeyOf(userId, anonymousId, clientId);
	const track = normalizePresenceTrack(input.track);

	await db.delete(presenceEntries).where(lte(presenceEntries.lastSeenAt, cutoffDate(now)));

	// After sign-in the still-fresh anonymous entry would double-count the same
	// visitor; the registered identity takes over immediately.
	if (userId && anonymousId) {
		await db
			.delete(presenceEntries)
			.where(and(eq(presenceEntries.anonymousId, anonymousId), isNull(presenceEntries.userId)));
	}

	const values = {
		userId,
		anonymousId: userId ? null : anonymousId,
		clientId,
		lastSeenAt: new Date(now),
		track
	};
	await db
		.insert(presenceEntries)
		.values({ key, ...values })
		.onConflictDoUpdate({ target: presenceEntries.key, set: values });

	touchCounter += 1;
	if (touchCounter % 64 === 0) {
		// Bound the table for rotating anonymous ids: keep the newest entries.
		await db.execute(
			sql`delete from presence_entries where key in (select key from presence_entries order by last_seen_at asc, key asc offset ${PRESENCE_MAX_ENTRIES - 1})`
		);
	}
}

export async function getPresenceSummary(now = Date.now()): Promise<PresenceSummary> {
	const rows = await db
		.select({
			userId: presenceEntries.userId,
			anonymousId: presenceEntries.anonymousId,
			lastSeenAt: presenceEntries.lastSeenAt,
			track: presenceEntries.track
		})
		.from(presenceEntries)
		.where(gt(presenceEntries.lastSeenAt, cutoffDate(now)));
	return summarizePresenceEntries(rows.map(toSnapshotEntry), now);
}

export async function getRegisteredPresence(
	now = Date.now()
): Promise<Record<string, PresenceUserState>> {
	const rows = await db
		.select({
			userId: presenceEntries.userId,
			anonymousId: presenceEntries.anonymousId,
			lastSeenAt: presenceEntries.lastSeenAt,
			track: presenceEntries.track
		})
		.from(presenceEntries)
		.where(and(gt(presenceEntries.lastSeenAt, cutoffDate(now)), isNotNull(presenceEntries.userId)));
	return collectRegisteredPresence(rows.map(toSnapshotEntry), now);
}

/** Test hook: clears all persisted presence rows. */
export async function resetPresence(): Promise<void> {
	await db.delete(presenceEntries);
}

/** Test hook: number of unexpired presence rows. */
export async function presenceEntryCount(now = Date.now()): Promise<number> {
	const [row] = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(presenceEntries)
		.where(gt(presenceEntries.lastSeenAt, cutoffDate(now)));
	return Number(row?.count ?? 0);
}
