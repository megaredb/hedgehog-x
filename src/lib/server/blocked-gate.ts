import { getSubscriptionRecord } from '$lib/server/subscriptions/entitlement';

// The blocked-account gate runs for every authenticated request. Only a
// successful "not blocked" lookup is cached: blocking deletes the user's
// sessions in setBlocked(), so a stale entry cannot keep a blocked account
// signed in, while never caching "blocked" keeps unblocking immediate.
const BLOCKED_TTL_MS = 10_000;
const MAX_CACHE_ENTRIES = 5000;
const notBlockedUntil = new Map<string, number>();

export interface BlockedGateDeps {
	/** Loads the current subscription record; must throw when the DB is unavailable. */
	load?: (userId: string) => Promise<{ blockedAt?: Date | null } | null>;
	now?: () => number;
	/** Skip the short-lived cache (session creation must always ask the DB). */
	fresh?: boolean;
}

async function defaultLoad(userId: string): Promise<{ blockedAt?: Date | null } | null> {
	return getSubscriptionRecord(userId);
}

function rememberNotBlocked(userId: string, now: number): void {
	if (notBlockedUntil.size >= MAX_CACHE_ENTRIES) {
		const oldest = notBlockedUntil.keys().next().value;
		if (oldest !== undefined) notBlockedUntil.delete(oldest);
	}
	notBlockedUntil.set(userId, now + BLOCKED_TTL_MS);
}

/**
 * Resolves whether an account is blocked. Database errors are rethrown (never
 * treated as "not blocked") and evict any cached negative result, so callers
 * can fail closed with 503 / deny session creation.
 */
export async function isBlockedUser(userId: string, deps: BlockedGateDeps = {}): Promise<boolean> {
	const now = deps.now?.() ?? Date.now();
	const cachedUntil = notBlockedUntil.get(userId);
	if (!deps.fresh && cachedUntil !== undefined && cachedUntil > now) return false;
	if (cachedUntil !== undefined) notBlockedUntil.delete(userId);
	let record: { blockedAt?: Date | null } | null;
	try {
		record = await (deps.load ?? defaultLoad)(userId);
	} catch (error) {
		notBlockedUntil.delete(userId);
		throw error;
	}
	if (record?.blockedAt) return true;
	rememberNotBlocked(userId, now);
	return false;
}

/** Drops the cached positive result for one account (e.g. after block changes). */
export function invalidateBlockedUser(userId: string): void {
	notBlockedUntil.delete(userId);
}

export function clearBlockedCache(): void {
	notBlockedUntil.clear();
}
