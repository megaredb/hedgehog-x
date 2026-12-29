import { readStorage } from '$lib/shared/lib/storage';

const FORCE_OFFLINE_KEY = 'hedgehog:force-offline';

/** Compact mobile UI: CSS mobile-tab portrait range plus the mobile-player width, including phone landscape. */
export const COMPACT_VIEWPORT_QUERY =
	'(max-width: 1023px) and (orientation: portrait), (max-width: 767px), (max-width: 960px) and (max-height: 500px) and (orientation: landscape)';

/** True when the current viewport is the compact mobile presentation. SSR-safe. */
export function isCompactViewport(): boolean {
	if (typeof window === 'undefined') return false;
	return window.matchMedia(COMPACT_VIEWPORT_QUERY).matches;
}

/** Subscribes to compact/wide viewport changes and reports the current value immediately. */
export function subscribeCompactViewport(listener: (compact: boolean) => void): () => void {
	if (typeof window === 'undefined') return () => {};
	const media = window.matchMedia(COMPACT_VIEWPORT_QUERY);
	const sync = () => listener(media.matches);
	sync();
	media.addEventListener('change', sync);
	return () => media.removeEventListener('change', sync);
}

/** True when the browser is offline or the user enabled forced offline mode. SSR-safe. */
export function isClientOffline(): boolean {
	if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
	return readStorage(FORCE_OFFLINE_KEY) === '1';
}

/** True when a drag event carries files (including the Firefox file drag MIME type). */
export function isFileDragEvent(event: DragEvent): boolean {
	const dataTransfer = event.dataTransfer;
	if (!dataTransfer) return false;
	const types = Array.from(dataTransfer.types);
	return (
		types.includes('Files') ||
		types.includes('application/x-moz-file') ||
		dataTransfer.files.length > 0
	);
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
