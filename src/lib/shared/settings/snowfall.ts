import { SNOWFALL_STORAGE_KEY } from '$lib/shared/constants';

export const SNOWFALL_CHANGED_EVENT = 'hedgehog:snowfall-changed';

/** Explicit user choice; null means "follow the site-wide seasonal switch". */
export function getStoredSnowfall(): boolean | null {
	if (typeof localStorage === 'undefined') return null;
	try {
		const raw = localStorage.getItem(SNOWFALL_STORAGE_KEY);
		if (raw === 'true') return true;
		if (raw === 'false') return false;
		return null;
	} catch {
		return null;
	}
}

export function setStoredSnowfall(enabled: boolean): void {
	try {
		localStorage.setItem(SNOWFALL_STORAGE_KEY, String(enabled));
	} catch {
		// Ignore storage errors (private mode / quota).
	}
	if (typeof document !== 'undefined') {
		document.documentElement.dataset.snowfall = enabled ? 'true' : 'false';
	}
	if (typeof window !== 'undefined') {
		window.dispatchEvent(new CustomEvent(SNOWFALL_CHANGED_EVENT, { detail: { enabled } }));
	}
}

/** Master off always wins; otherwise the user follows the seasonal default (on). */
export function isSnowfallActive(masterEnabled: boolean, stored: boolean | null): boolean {
	return masterEnabled && (stored ?? true);
}
