import {
	isValidPlaybackRate,
	isValidSeekStep,
	type PlaybackRate,
	type SeekStep
} from '$lib/shared/settings/values';

export type ThemePreference = 'light' | 'dark' | 'system';

/** Account-wide notification categories (push/quiet are per device and excluded). */
export const NOTIFICATION_PREFERENCE_FIELD_KEYS = [
	'chapterNotifications',
	'paymentNotifications',
	'subscriptionExpiryNotifications',
	'systemNotifications',
	'leaderboardNotifications',
	'proposalNotifications',
	'broadcastOfficialNotifications',
	'broadcastCommunityNotifications',
	'telegramNotifications',
	'telegramQuiet'
] as const;

export type NotificationPreferenceFieldKey = (typeof NOTIFICATION_PREFERENCE_FIELD_KEYS)[number];

export const PREFERENCE_FIELD_KEYS = [
	'theme',
	'sidebarCollapsed',
	'seekStep',
	'playbackRate',
	'autoAdvance',
	'wakeLock',
	'reduceMotion',
	'snowfall',
	'volume',
	'lastPlayerState',
	...NOTIFICATION_PREFERENCE_FIELD_KEYS
] as const;

export type PreferenceFieldKey = (typeof PREFERENCE_FIELD_KEYS)[number];

export interface LastPlayerState {
	chapterId: string;
	versionId: string;
	currentTime: number;
	duration?: number;
	trackTitle?: string;
	bookId?: string;
	volumeId?: string;
	updatedAt: number;
}

export interface UserPreferencesPatch {
	theme?: ThemePreference;
	sidebarCollapsed?: boolean;
	seekStep?: SeekStep;
	playbackRate?: PlaybackRate;
	autoAdvance?: boolean;
	wakeLock?: boolean;
	reduceMotion?: boolean;
	snowfall?: boolean;
	volume?: number;
	lastPlayerState?: LastPlayerState | null;
	chapterNotifications?: boolean;
	paymentNotifications?: boolean;
	subscriptionExpiryNotifications?: boolean;
	systemNotifications?: boolean;
	leaderboardNotifications?: boolean;
	proposalNotifications?: boolean;
	broadcastOfficialNotifications?: boolean;
	broadcastCommunityNotifications?: boolean;
	telegramNotifications?: boolean;
	telegramQuiet?: boolean;
	updatedAt?: number;
	fieldTimestamps?: Partial<Record<PreferenceFieldKey, number>>;
}

export interface UserPreferencesRecord {
	theme: ThemePreference | null;
	sidebarCollapsed: boolean | null;
	seekStep: SeekStep | null;
	playbackRate: PlaybackRate | null;
	autoAdvance: boolean | null;
	wakeLock: boolean | null;
	reduceMotion: boolean | null;
	snowfall: boolean | null;
	volume: number | null;
	lastPlayerState: LastPlayerState | null;
	chapterNotifications: boolean | null;
	paymentNotifications: boolean | null;
	subscriptionExpiryNotifications: boolean | null;
	systemNotifications: boolean | null;
	leaderboardNotifications: boolean | null;
	proposalNotifications: boolean | null;
	broadcastOfficialNotifications: boolean | null;
	broadcastCommunityNotifications: boolean | null;
	telegramNotifications: boolean | null;
	telegramQuiet: boolean | null;
	updatedAt: number;
}

export function isValidThemePreference(val: unknown): val is ThemePreference {
	return val === 'light' || val === 'dark' || val === 'system';
}

export function isValidVolume(val: unknown): val is number {
	return typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= 1;
}

export function clampVolume(val: number): number {
	return Math.round(Math.max(0, Math.min(1, val)) * 1000) / 1000;
}

export function normalizeLastPlayerState(raw: unknown, now = Date.now()): LastPlayerState | null {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
	const row = raw as Record<string, unknown>;
	const chapterId = typeof row.chapterId === 'string' ? row.chapterId.trim().slice(0, 128) : '';
	if (!chapterId) return null;
	const rawVersion = typeof row.versionId === 'string' ? row.versionId.trim().slice(0, 64) : '';
	const versionId = rawVersion || 'default';
	const rawTime = Number(row.currentTime);
	const currentTime =
		Number.isFinite(rawTime) && rawTime >= 0 ? Math.min(86_400, Math.floor(rawTime)) : 0;
	const rawDuration = Number(row.duration);
	const duration =
		Number.isFinite(rawDuration) && rawDuration > 0
			? Math.min(86_400, Math.floor(rawDuration))
			: undefined;
	const trackTitle =
		typeof row.trackTitle === 'string' && row.trackTitle.trim()
			? row.trackTitle.trim().slice(0, 255)
			: undefined;
	const bookId =
		typeof row.bookId === 'string' && row.bookId.trim()
			? row.bookId.trim().slice(0, 128)
			: undefined;
	const volumeId =
		typeof row.volumeId === 'string' && row.volumeId.trim()
			? row.volumeId.trim().slice(0, 128)
			: undefined;
	const rawUpdated = typeof row.updatedAt === 'number' ? row.updatedAt : now;
	const updatedAt =
		Number.isFinite(rawUpdated) && rawUpdated > 0 ? Math.min(rawUpdated, now + 5 * 60_000) : now;

	return {
		chapterId,
		versionId,
		currentTime,
		...(duration !== undefined ? { duration } : {}),
		...(trackTitle !== undefined ? { trackTitle } : {}),
		...(bookId !== undefined ? { bookId } : {}),
		...(volumeId !== undefined ? { volumeId } : {}),
		updatedAt
	};
}

/**
 * Validates and extracts a strict preferences patch from untrusted client/API input.
 * Returns null when no valid fields remain.
 */
export function normalizePreferencesPatch(
	raw: unknown,
	now = Date.now()
): UserPreferencesPatch | null {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
	const row = raw as Record<string, unknown>;
	const out: UserPreferencesPatch = {};
	let hasField = false;

	if (isValidThemePreference(row.theme)) {
		out.theme = row.theme;
		hasField = true;
	}
	if (typeof row.sidebarCollapsed === 'boolean') {
		out.sidebarCollapsed = row.sidebarCollapsed;
		hasField = true;
	}
	if (isValidSeekStep(row.seekStep)) {
		out.seekStep = row.seekStep;
		hasField = true;
	}
	if (isValidPlaybackRate(row.playbackRate)) {
		out.playbackRate = row.playbackRate;
		hasField = true;
	}
	if (typeof row.autoAdvance === 'boolean') {
		out.autoAdvance = row.autoAdvance;
		hasField = true;
	}
	if (typeof row.wakeLock === 'boolean') {
		out.wakeLock = row.wakeLock;
		hasField = true;
	}
	if (typeof row.reduceMotion === 'boolean') {
		out.reduceMotion = row.reduceMotion;
		hasField = true;
	}
	if (typeof row.snowfall === 'boolean') {
		out.snowfall = row.snowfall;
		hasField = true;
	}
	if (isValidVolume(row.volume)) {
		out.volume = clampVolume(row.volume);
		hasField = true;
	}
	if ('lastPlayerState' in row) {
		if (row.lastPlayerState === null) {
			out.lastPlayerState = null;
			hasField = true;
		} else {
			const normalizedState = normalizeLastPlayerState(row.lastPlayerState, now);
			if (normalizedState) {
				out.lastPlayerState = normalizedState;
				hasField = true;
			}
		}
	}
	for (const key of NOTIFICATION_PREFERENCE_FIELD_KEYS) {
		if (typeof row[key] === 'boolean') {
			out[key] = row[key];
			hasField = true;
		}
	}

	if (!hasField) return null;

	const rawUpdated = typeof row.updatedAt === 'number' ? row.updatedAt : now;
	out.updatedAt =
		Number.isFinite(rawUpdated) && rawUpdated > 0 ? Math.min(rawUpdated, now + 5 * 60_000) : now;

	if (
		row.fieldTimestamps &&
		typeof row.fieldTimestamps === 'object' &&
		!Array.isArray(row.fieldTimestamps)
	) {
		const rawFieldTs = row.fieldTimestamps as Record<string, unknown>;
		const normalizedFieldTs: Partial<Record<PreferenceFieldKey, number>> = {};
		let hasFieldTs = false;
		for (const key of PREFERENCE_FIELD_KEYS) {
			if (out[key] === undefined) continue;
			const ts = rawFieldTs[key];
			if (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) {
				normalizedFieldTs[key] = Math.min(ts, now + 5 * 60_000);
				hasFieldTs = true;
			}
		}
		if (hasFieldTs) {
			out.fieldTimestamps = normalizedFieldTs;
		}
	}

	return out;
}

/**
 * Combines multiple queued patches into one coalesced patch while preserving
 * per-field timestamps so older offline edits do not inherit a newer field's
 * timestamp and clobber another device's change.
 */
export function mergePreferencesPatches(
	patches: ReadonlyArray<UserPreferencesPatch>
): UserPreferencesPatch | null {
	let merged: UserPreferencesPatch | null = null;
	const fieldTimestamps: Partial<Record<PreferenceFieldKey, number>> = {};
	let maxUpdatedAt = 0;

	for (const patch of patches) {
		const valid = normalizePreferencesPatch(patch);
		if (!valid) continue;
		const fallbackTs = valid.updatedAt ?? 0;
		maxUpdatedAt = Math.max(maxUpdatedAt, fallbackTs);

		for (const key of PREFERENCE_FIELD_KEYS) {
			const incoming = valid[key];
			if (incoming === undefined) continue;
			const incomingTs = valid.fieldTimestamps?.[key] ?? fallbackTs;
			const existingTs = fieldTimestamps[key];
			if (existingTs === undefined || incomingTs >= existingTs) {
				if (!merged) merged = {};
				(merged as Record<string, unknown>)[key] = incoming;
				fieldTimestamps[key] = incomingTs;
				maxUpdatedAt = Math.max(maxUpdatedAt, incomingTs);
			}
		}
	}

	if (!merged) return null;
	merged.updatedAt = maxUpdatedAt;

	// Attach per-field timestamps whenever at least one field has an older timestamp
	// than the overall patch updatedAt.
	const tsValues = Object.values(fieldTimestamps).filter((v): v is number => typeof v === 'number');
	if (tsValues.some((ts) => ts !== maxUpdatedAt)) {
		merged.fieldTimestamps = fieldTimestamps;
	}

	return merged;
}
