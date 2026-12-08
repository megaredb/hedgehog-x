export const SYNC_COOLDOWN_BASE_MS = 30_000;
export const SYNC_COOLDOWN_MAX_MS = 10 * 60_000;
const COOLDOWN_STORAGE_KEY = 'hedgehog:user-sync:cooldown-until';

/** Exponential backoff after a failed sync; zero means "no failure yet". */
export function syncCooldownMs(failures: number): number {
	if (!Number.isFinite(failures) || failures <= 0) return 0;
	return Math.min(SYNC_COOLDOWN_MAX_MS, SYNC_COOLDOWN_BASE_MS * 2 ** (Math.floor(failures) - 1));
}

export function readSharedSyncCooldown(now = Date.now()): number {
	if (typeof localStorage === 'undefined') return 0;
	try {
		const value = Number(localStorage.getItem(COOLDOWN_STORAGE_KEY) ?? 0);
		return Number.isFinite(value) && value > now ? value : 0;
	} catch {
		return 0;
	}
}

export function writeSharedSyncCooldown(until: number): void {
	if (typeof localStorage === 'undefined') return;
	try {
		if (until > Date.now()) localStorage.setItem(COOLDOWN_STORAGE_KEY, String(until));
		else localStorage.removeItem(COOLDOWN_STORAGE_KEY);
	} catch {
		// Private mode/storage full: per-tab cooldown still works.
	}
}
