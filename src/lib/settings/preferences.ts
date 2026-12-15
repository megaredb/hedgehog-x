import { isValidPlaybackRate, isValidSeekStep, type PlaybackRate, type SeekStep } from './values';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface UserPreferencesPatch {
	theme?: ThemePreference;
	sidebarCollapsed?: boolean;
	seekStep?: SeekStep;
	playbackRate?: PlaybackRate;
	autoAdvance?: boolean;
	wakeLock?: boolean;
	reduceMotion?: boolean;
	volume?: number;
	updatedAt?: number;
}

export interface UserPreferencesRecord {
	theme: ThemePreference | null;
	sidebarCollapsed: boolean | null;
	seekStep: SeekStep | null;
	playbackRate: PlaybackRate | null;
	autoAdvance: boolean | null;
	wakeLock: boolean | null;
	reduceMotion: boolean | null;
	volume: number | null;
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
	if (isValidVolume(row.volume)) {
		out.volume = clampVolume(row.volume);
		hasField = true;
	}

	if (!hasField) return null;

	const rawUpdated = typeof row.updatedAt === 'number' ? row.updatedAt : now;
	out.updatedAt =
		Number.isFinite(rawUpdated) && rawUpdated > 0 ? Math.min(rawUpdated, now + 5 * 60_000) : now;

	return out;
}

/** Combines multiple queued patches in chronological order into one coalesced patch. */
export function mergePreferencesPatches(
	patches: ReadonlyArray<UserPreferencesPatch>
): UserPreferencesPatch | null {
	let merged: UserPreferencesPatch | null = null;
	for (const patch of patches) {
		const valid = normalizePreferencesPatch(patch);
		if (!valid) continue;
		const prevUpdated: number = merged?.updatedAt ?? 0;
		merged = {
			...(merged ?? {}),
			...valid,
			updatedAt: Math.max(prevUpdated, valid.updatedAt ?? 0)
		};
	}
	return merged;
}
