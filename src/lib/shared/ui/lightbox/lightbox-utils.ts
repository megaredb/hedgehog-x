export const LIGHTBOX_MIN_ZOOM = 1;
export const LIGHTBOX_MAX_ZOOM = 5;
export const LIGHTBOX_ZOOM_STEP = 0.5;
export const LIGHTBOX_DOUBLE_CLICK_ZOOM = 2.25;
export const LIGHTBOX_WHEEL_FACTOR = 1.18;

export interface LightboxView {
	zoom: number;
	panX: number;
	panY: number;
}

export interface LightboxPoint {
	x: number;
	y: number;
}

export function resetLightboxView(): LightboxView {
	return { zoom: LIGHTBOX_MIN_ZOOM, panX: 0, panY: 0 };
}

export function clampLightboxZoom(value: number): number {
	if (!Number.isFinite(value)) return LIGHTBOX_MIN_ZOOM;
	return Math.min(LIGHTBOX_MAX_ZOOM, Math.max(LIGHTBOX_MIN_ZOOM, value));
}

/**
 * Zooms toward a stage-center-relative point, keeping that image pixel under the pointer.
 * Returning to the minimum zoom always resets the pan.
 */
export function zoomLightboxAtPoint(
	view: LightboxView,
	nextZoomRaw: number,
	point: LightboxPoint | null = null
): LightboxView {
	const zoom = clampLightboxZoom(nextZoomRaw);
	if (zoom <= LIGHTBOX_MIN_ZOOM) return resetLightboxView();
	if (!point) return { ...view, zoom };
	const ratio = zoom / view.zoom;
	return {
		zoom,
		panX: point.x - (point.x - view.panX) * ratio,
		panY: point.y - (point.y - view.panY) * ratio
	};
}

export function wheelLightboxZoom(
	view: LightboxView,
	deltaY: number,
	point: LightboxPoint | null = null
): LightboxView {
	const factor = deltaY < 0 ? LIGHTBOX_WHEEL_FACTOR : 1 / LIGHTBOX_WHEEL_FACTOR;
	return zoomLightboxAtPoint(view, view.zoom * factor, point);
}

export interface LightboxPinchInput {
	/** The view captured when the two-finger gesture started. */
	view: LightboxView;
	initialDistance: number;
	initialMidX: number;
	initialMidY: number;
	currentDistance: number;
	currentMidX: number;
	currentMidY: number;
}

/** Resolves the view for a two-finger pinch around the midpoint of both touches. */
export function pinchLightboxView(input: LightboxPinchInput): LightboxView {
	const { view, initialDistance, initialMidX, initialMidY } = input;
	if (initialDistance <= 0) return view;
	const zoom = clampLightboxZoom(view.zoom * (input.currentDistance / initialDistance));
	if (zoom <= LIGHTBOX_MIN_ZOOM) return resetLightboxView();
	const ratio = zoom / view.zoom;
	return {
		zoom,
		panX: input.currentMidX - (initialMidX - view.panX) * ratio,
		panY: input.currentMidY - (initialMidY - view.panY) * ratio
	};
}

/** Returns the next candidate index, or null when every candidate has failed. */
export function advanceLightboxCandidate(index: number, candidateCount: number): number | null {
	const next = index + 1;
	return next < candidateCount ? next : null;
}

/** Wraps Tab focus inside the dialog; returns null when the browser default is fine. */
export function resolveLightboxTabTarget(
	active: Element | null,
	focusable: readonly HTMLElement[],
	shiftKey: boolean
): HTMLElement | null {
	if (focusable.length === 0) return null;
	const first = focusable[0];
	const last = focusable[focusable.length - 1];
	if (shiftKey && active === first) return last;
	if (!shiftKey && active === last) return first;
	return null;
}
