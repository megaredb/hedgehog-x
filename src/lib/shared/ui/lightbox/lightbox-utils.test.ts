import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	LIGHTBOX_DOUBLE_CLICK_ZOOM,
	LIGHTBOX_MAX_ZOOM,
	LIGHTBOX_MIN_ZOOM,
	LIGHTBOX_WHEEL_FACTOR,
	advanceLightboxCandidate,
	clampLightboxZoom,
	pinchLightboxView,
	resetLightboxView,
	resolveLightboxTabTarget,
	wheelLightboxZoom,
	zoomLightboxAtPoint
} from '$lib/shared/ui/lightbox/lightbox-utils';

describe('lightbox-utils', () => {
	it('clamps zoom to the supported range and resets the default view', () => {
		assert.equal(clampLightboxZoom(0.2), LIGHTBOX_MIN_ZOOM);
		assert.equal(clampLightboxZoom(9), LIGHTBOX_MAX_ZOOM);
		assert.equal(clampLightboxZoom(2.5), 2.5);
		assert.equal(clampLightboxZoom(Number.NaN), LIGHTBOX_MIN_ZOOM);
		assert.deepEqual(resetLightboxView(), { zoom: 1, panX: 0, panY: 0 });
		assert.equal(LIGHTBOX_DOUBLE_CLICK_ZOOM > LIGHTBOX_MIN_ZOOM, true);
	});

	it('zooms around the pointer and keeps the anchor pixel stable', () => {
		const zoomed = zoomLightboxAtPoint({ zoom: 1, panX: 0, panY: 0 }, 2, { x: 100, y: 50 });
		assert.deepEqual(zoomed, { zoom: 2, panX: -100, panY: -50 });

		// The same image point stays under the cursor after another relative zoom.
		const again = zoomLightboxAtPoint(zoomed, 3, { x: 100, y: 50 });
		assert.equal(again.zoom, 3);
		assert.equal((100 - again.panX) / again.zoom, 100);
		assert.equal((50 - again.panY) / again.zoom, 50);
	});

	it('resets pan when zooming back to 1 and preserves it for button zoom', () => {
		const zoomed = { zoom: 2, panX: -100, panY: -50 };
		assert.deepEqual(zoomLightboxAtPoint(zoomed, 1), { zoom: 1, panX: 0, panY: 0 });
		assert.deepEqual(zoomLightboxAtPoint(zoomed, 2.5), { zoom: 2.5, panX: -100, panY: -50 });
		assert.deepEqual(zoomLightboxAtPoint(zoomed, 99), { zoom: 5, panX: -100, panY: -50 });
	});

	it('applies the wheel direction factor at the pointer', () => {
		const start = { zoom: 2, panX: 0, panY: 0 };
		const zoomIn = wheelLightboxZoom(start, -100, { x: 10, y: 10 });
		assert.equal(zoomIn.zoom, 2 * LIGHTBOX_WHEEL_FACTOR);
		const zoomOut = wheelLightboxZoom(zoomIn, 100, { x: 10, y: 10 });
		assert.ok(Math.abs(zoomOut.zoom - 2) < 1e-9);
	});

	it('resolves a two-finger pinch from its initial snapshot', () => {
		const view = { zoom: 1, panX: 0, panY: 0 };
		const next = pinchLightboxView({
			view,
			initialDistance: 100,
			initialMidX: 0,
			initialMidY: 0,
			currentDistance: 200,
			currentMidX: 10,
			currentMidY: 0
		});
		assert.equal(next.zoom, 2);
		assert.equal(next.panX, 10);
		assert.equal(next.panY, 0);

		const shrunk = pinchLightboxView({
			view,
			initialDistance: 100,
			initialMidX: 0,
			initialMidY: 0,
			currentDistance: 40,
			currentMidX: 0,
			currentMidY: 0
		});
		assert.deepEqual(shrunk, { zoom: 1, panX: 0, panY: 0 });

		const unchanged = { zoom: 1.5, panX: 4, panY: -3 };
		assert.deepEqual(
			pinchLightboxView({
				view: unchanged,
				initialDistance: 0,
				initialMidX: 0,
				initialMidY: 0,
				currentDistance: 100,
				currentMidX: 0,
				currentMidY: 0
			}),
			unchanged
		);
	});

	it('advances fallback candidates and reports exhaustion', () => {
		assert.equal(advanceLightboxCandidate(0, 3), 1);
		assert.equal(advanceLightboxCandidate(1, 3), 2);
		assert.equal(advanceLightboxCandidate(2, 3), null);
		assert.equal(advanceLightboxCandidate(0, 1), null);
	});

	it('wraps Tab focus only at the dialog edges', () => {
		const fake = (id: string) => ({ id }) as unknown as HTMLElement;
		const first = fake('first');
		const middle = fake('middle');
		const last = fake('last');
		const items = [first, middle, last];
		assert.equal(resolveLightboxTabTarget(first, items, true), last);
		assert.equal(resolveLightboxTabTarget(last, items, false), first);
		assert.equal(resolveLightboxTabTarget(middle, items, false), null);
		assert.equal(resolveLightboxTabTarget(first, items, false), null);
		assert.equal(resolveLightboxTabTarget(last, items, true), null);
		assert.equal(resolveLightboxTabTarget(first, [], false), null);
	});
});
