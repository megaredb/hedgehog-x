import {
	PRESENCE_TITLE_MAX,
	PRESENCE_TTL_MS,
	type PresenceSummary,
	type PresenceTrack,
	type PresenceUserState
} from '$lib/shared/lib/presence';

export const PRESENCE_MAX_ENTRIES = 5_000;
export const PRESENCE_MAX_CLIENT_ID_LENGTH = 64;
export const PRESENCE_MAX_ANONYMOUS_ID_LENGTH = 64;

/** Minimal persisted presence row used by the pure aggregation helpers. */
export interface PresenceSnapshotEntry {
	userId: string | null;
	anonymousId: string | null;
	lastSeenAt: number;
	track: PresenceTrack | null;
}

export function presenceIdentityOf(userId: string | null, anonymousId: string | null): string {
	return userId ? 'u:' + userId : 'a:' + (anonymousId ?? '');
}

export function presenceKeyOf(
	userId: string | null,
	anonymousId: string | null,
	clientId: string
): string {
	return `${presenceIdentityOf(userId, anonymousId)}:${clientId}`;
}

export function normalizePresenceClientId(clientId: string | null | undefined): string {
	return (clientId ?? '').trim().slice(0, PRESENCE_MAX_CLIENT_ID_LENGTH) || 'default';
}

export function normalizePresenceTrack(
	track: PresenceTrack | null | undefined
): PresenceTrack | null {
	if (!track) return null;
	const title = track.title.trim().slice(0, PRESENCE_TITLE_MAX);
	if (!title) return null;
	return { title, kind: track.kind, isPlaying: Boolean(track.isPlaying) };
}

export function summarizePresenceEntries(
	entries: Iterable<PresenceSnapshotEntry>,
	now: number
): PresenceSummary {
	const identities = new Set<string>();
	const registeredUsers = new Set<string>();
	const listening = new Set<string>();
	for (const entry of entries) {
		if (now - entry.lastSeenAt >= PRESENCE_TTL_MS) continue;
		const identity = presenceIdentityOf(entry.userId, entry.anonymousId);
		identities.add(identity);
		if (entry.userId) registeredUsers.add(entry.userId);
		if (entry.track?.isPlaying) listening.add(identity);
	}
	return { total: identities.size, registered: registeredUsers.size, listening: listening.size };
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
export function collectRegisteredPresence(
	entries: Iterable<PresenceSnapshotEntry>,
	now: number
): Record<string, PresenceUserState> {
	const accumulators = new Map<string, UserPresenceAccumulator>();
	for (const entry of entries) {
		if (!entry.userId) continue;
		if (now - entry.lastSeenAt >= PRESENCE_TTL_MS) continue;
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
