import { REDUCE_MOTION_STORAGE_KEY } from '$lib/shared/constants/settings';
import { parseReduceMotion } from '$lib/shared/settings/values';

/**
 * App-level "reduce motion" preference.
 *
 * WCAG 2.2.2 needs a way to stop automatically moving content (marquee titles,
 * looping decorative animation) that does not depend on changing the OS setting.
 * The preference is mirrored onto <html data-reduce-motion="true"> so plain CSS
 * can freeze the animations without each component subscribing to a store.
 */
export function getStoredReduceMotion(): boolean {
	if (typeof localStorage === 'undefined') return false;
	try {
		return parseReduceMotion(localStorage.getItem(REDUCE_MOTION_STORAGE_KEY)) ?? false;
	} catch {
		return false;
	}
}

export function applyReduceMotion(value: boolean): void {
	if (typeof document === 'undefined') return;
	document.documentElement.dataset.reduceMotion = value ? 'true' : 'false';
}

export function setStoredReduceMotion(value: boolean): void {
	try {
		localStorage.setItem(REDUCE_MOTION_STORAGE_KEY, String(value));
	} catch {
		// Ignore storage errors (private mode / quota).
	}
	applyReduceMotion(value);
}

/** Reads the stored preference and mirrors it onto <html>. Safe to call on mount. */
export function initReduceMotion(): boolean {
	const value = getStoredReduceMotion();
	applyReduceMotion(value);
	return value;
}
