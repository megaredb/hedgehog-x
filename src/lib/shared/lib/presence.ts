/**
 * Shared presence constants and types. SSR-safe: no window/document/svelte imports.
 * Online presence is ephemeral and stored in PostgreSQL with a short TTL
 * (server/presence.ts), so it is shared across app instances.
 */
export const PRESENCE_TTL_MS = 30_000;
export const PRESENCE_HEARTBEAT_MS = 20_000;
export const PRESENCE_POLL_MS = 15_000;
export const PRESENCE_COOKIE_NAME = 'hedgehog_presence_id';
export const PRESENCE_TITLE_MAX = 200;
export const PRESENCE_CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export const PRESENCE_TRACK_KINDS = ['chapter', 'broadcast', 'clip'] as const;
export type PresenceTrackKind = (typeof PRESENCE_TRACK_KINDS)[number];

export interface PresenceTrack {
	title: string;
	kind: PresenceTrackKind;
	isPlaying: boolean;
}

export interface PresenceSummary {
	total: number;
	registered: number;
	listening: number;
}

export interface PresenceUserState {
	listening: boolean;
	track: PresenceTrack | null;
	lastSeenAt: number;
}

export interface PresenceAdminResponse {
	summary: PresenceSummary;
	users: Record<string, PresenceUserState>;
	serverNow: number;
}

export interface PresenceHeartbeatResponse {
	ok: true;
	serverNow: number;
}

export function emptyPresenceSummary(): PresenceSummary {
	return { total: 0, registered: 0, listening: 0 };
}
