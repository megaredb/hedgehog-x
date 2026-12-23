import { readStorage } from '$lib/shared/lib/storage';

const FORCE_OFFLINE_KEY = 'hedgehog:force-offline';

/** True when the browser is offline or the user enabled forced offline mode. SSR-safe. */
export function isClientOffline(): boolean {
	if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
	return readStorage(FORCE_OFFLINE_KEY) === '1';
}

/** Reads the current PWA display mode (standalone or minimal-ui). Returns false outside the browser. */
export function isPwaStandalone(): boolean {
	if (typeof window === 'undefined') return false;
	return (
		window.matchMedia('(display-mode: standalone)').matches ||
		window.matchMedia('(display-mode: minimal-ui)').matches ||
		(window.navigator as Navigator & { standalone?: boolean }).standalone === true
	);
}

/**
 * Subscribes to PWA display-mode changes and reports the current value immediately.
 * Returns an unsubscribe function; a no-op outside the browser.
 */
export function subscribePwaStandalone(listener: (standalone: boolean) => void): () => void {
	if (typeof window === 'undefined') return () => {};
	const standalone = window.matchMedia('(display-mode: standalone)');
	const minimalUi = window.matchMedia('(display-mode: minimal-ui)');
	const sync = () => {
		listener(
			standalone.matches ||
				minimalUi.matches ||
				(window.navigator as Navigator & { standalone?: boolean }).standalone === true
		);
	};
	sync();
	standalone.addEventListener('change', sync);
	minimalUi.addEventListener('change', sync);
	return () => {
		standalone.removeEventListener('change', sync);
		minimalUi.removeEventListener('change', sync);
	};
}
