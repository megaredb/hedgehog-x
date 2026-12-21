import {
	PRESENCE_TITLE_MAX,
	PRESENCE_TTL_MS,
	type PresenceSummary,
	type PresenceTrack,
	type PresenceUserState
} from '$lib/presence';

interface PresenceEntry {
	userId: string | null;
	anonymousId: string | null;
	lastSeenAt: number;
	track: PresenceTrack | null;
}

export interface PresenceTouchInput {
	userId?: string | null;
	anonymousId?: string | null;
	clientId?: string | null;
	track?: PresenceTrack | null;
	now?: number;
}

/** Bounded process-local map: a fresh anonymous id must not grow memory forever. */
const MAX_ENTRIES = 5_000;
const MAX_CLIENT_ID_LENGTH = 64;
const entries = new Map<string, PresenceEntry>();

function identityOf(userId: string | null, anonymousId: string | null): string {
	return userId ? 'u:' + userId : 'a:' + (anonymousId ?? '');
}

function purgeExpired(now: number): void {
	for (const [key, entry] of entries) {
		if (now - entry.lastSeenAt >= PRESENCE_TTL_MS) entries.delete(key);
	}
}

function normalizeTrack(track: PresenceTrack | null | undefined): PresenceTrack | null {
	if (!track) return null;
	const title = track.title.trim().slice(0, PRESENCE_TITLE_MAX);
	if (!title) return null;
	return { title, kind: track.kind, isPlaying: Boolean(track.isPlaying) };
}

/**
 * Records a page/player heartbeat. Registered users come from the session
 * (`locals.user`), never from the request body. Anonymous visitors are keyed
 * by the server-issued cookie. A user with several tabs has several entries,
 * while summaries count the person once.
 */
export function touchPresence(input: PresenceTouchInput): void {
	const now = input.now ?? Date.now();
	const userId = input.userId?.trim() || null;
	const anonymousId = input.anonymousId?.trim() || null;
	if (!userId && !anonymousId) return;

	purgeExpired(now);

	// After sign-in the still-fresh anonymous entry would double-count the same
	// visitor; the registered identity takes over immediately.
	if (userId && anonymousId) {
		for (const [key, entry] of entries) {
			if (!entry.userId && entry.anonymousId === anonymousId) entries.delete(key);
		}
	}

	const clientId = (input.clientId ?? '').trim().slice(0, MAX_CLIENT_ID_LENGTH) || 'default';
	const key = `${identityOf(userId, anonymousId)}:${clientId}`;
	// Re-insert so Map order stays least-recently-seen first for eviction.
	entries.delete(key);
	if (entries.size >= MAX_ENTRIES) {
		purgeExpired(now);
		while (entries.size >= MAX_ENTRIES) {
			const oldest = entries.keys().next().value;
			if (oldest === undefined) break;
			entries.delete(oldest);
		}
	}
	entries.set(key, {
		userId,
		anonymousId: userId ? null : anonymousId,
		lastSeenAt: now,
		track: normalizeTrack(input.track)
	});
}

export function getPresenceSummary(now = Date.now()): PresenceSummary {
	purgeExpired(now);
	const identities = new Set<string>();
	const registeredUsers = new Set<string>();
	const listening = new Set<string>();
	for (const entry of entries.values()) {
		const identity = identityOf(entry.userId, entry.anonymousId);
		identities.add(identity);
		if (entry.userId) registeredUsers.add(entry.userId);
		if (entry.track?.isPlaying) listening.add(identity);
	}
	return {
		total: identities.size,
		registered: registeredUsers.size,
		listening: listening.size
	};
}

interface UserPresenceAccumulator {
	listening: boolean;
	playingTrack: PresenceTrack | null;
	playingAt: number;
	latestTrack: PresenceTrack | null;
	latestAt: number;
	lastSeenAt: number;
}

/**
 * Registered-only view for the admin users list. When tabs disagree, the
 * freshest playing tab wins the track; if none is playing, the freshest paused
 * track is kept so the admin can still show what the user had open.
 */
export function getRegisteredPresence(now = Date.now()): Record<string, PresenceUserState> {
	purgeExpired(now);
	const accumulators = new Map<string, UserPresenceAccumulator>();
	for (const entry of entries.values()) {
		if (!entry.userId) continue;
		const userId = entry.userId;
		let acc = accumulators.get(userId);
		if (!acc) {
			acc = {
				listening: false,
				playingTrack: null,
				playingAt: -Infinity,
				latestTrack: null,
				latestAt: -Infinity,
				lastSeenAt: 0
			};
			accumulators.set(userId, acc);
		}
		if (entry.lastSeenAt > acc.lastSeenAt) acc.lastSeenAt = entry.lastSeenAt;
		if (entry.lastSeenAt >= acc.latestAt) {
			acc.latestAt = entry.lastSeenAt;
			acc.latestTrack = entry.track;
		}
		if (entry.track?.isPlaying) {
			acc.listening = true;
			if (entry.lastSeenAt >= acc.playingAt) {
				acc.playingAt = entry.lastSeenAt;
				acc.playingTrack = entry.track;
			}
		}
	}
	const result: Record<string, PresenceUserState> = {};
	for (const [userId, acc] of accumulators) {
		result[userId] = {
			listening: acc.listening,
			track: acc.playingTrack ?? acc.latestTrack,
			lastSeenAt: acc.lastSeenAt
		};
	}
	return result;
}

/** Test hook: presence is in-memory and process-local. */
export function resetPresence(): void {
	entries.clear();
}

/** Test hook: current number of tracked tab entries. */
export function presenceEntryCount(): number {
	return entries.size;
}
