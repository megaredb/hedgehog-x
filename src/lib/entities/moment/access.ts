export type TimecodeAccess = 'default' | 'whitelist' | 'blacklist';
export type TimecodeAccessMode = 'all' | 'whitelist';

export function normalizeTimecodeAccess(raw: unknown): TimecodeAccess {
	if (raw === 'whitelist' || raw === 'blacklist') return raw;
	return 'default';
}

export function normalizeTimecodeAccessMode(raw: unknown): TimecodeAccessMode {
	return raw === 'whitelist' ? 'whitelist' : 'all';
}

export interface TimecodeUserEligibilityInput {
	id?: string | null;
	role?: string | null;
	timecodeAccess?: string | null;
}

export interface TimecodeFeatureConfig {
	timecodeSubmissionsEnabled: boolean;
	timecodeSubmissionsAccessMode: TimecodeAccessMode;
}

/**
 * Determines whether a user can submit chapter timecodes / illustration pins.
 * - Guests and blacklisted users are never allowed.
 * - Whitelisted users are allowed whenever submissions are enabled.
 * - Admins/authors are allowed whenever submissions are enabled (unless explicitly blacklisted).
 * - Regular ('default') users are allowed when enabled and accessMode === 'all'.
 */
export function canUserSubmitTimecodes(
	user: TimecodeUserEligibilityInput | null | undefined,
	features: TimecodeFeatureConfig,
	options?: { isSubscriptionBlocked?: boolean }
): boolean {
	if (!user?.id) return false;
	if (!features.timecodeSubmissionsEnabled) return false;
	if (options?.isSubscriptionBlocked) return false;

	const access = normalizeTimecodeAccess(user.timecodeAccess);
	if (access === 'blacklist') return false;
	if (access === 'whitelist') return true;
	if (user.role === 'admin' || user.role === 'author') return true;

	return features.timecodeSubmissionsAccessMode === 'all';
}
