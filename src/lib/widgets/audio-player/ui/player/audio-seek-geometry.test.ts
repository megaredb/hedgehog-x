import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	SEEK_THUMB_INSET_PX,
	SEEK_THUMB_SIZE_PX,
	clampSeekPercent,
	seekLeftStyle,
	seekOffsetPx,
	seekPercentFromClientX,
	seekPercentFromPosition,
	seekPercentFromZoomDrag,
	seekPlaybackPercents,
	seekTooltipLeft,
	seekZoomFactorFromDrag,
	seekZoomRangePercent,
	SEEK_ZOOM_MAX,
	SEEK_ZOOM_STEP_PX,
	SEEK_ZOOM_THRESHOLD_PX
} from '$lib/widgets/audio-player/ui/seek-parts/seek-geometry';

describe('seek slider geometry', () => {
	it('maps the whole thumb travel to 0–100 and clamps pointers outside it', () => {
		const bounds = { left: 20, width: 400 };
		assert.equal(SEEK_THUMB_INSET_PX, SEEK_THUMB_SIZE_PX / 2);
		assert.equal(seekPercentFromClientX(20 + 7, bounds), 0);
		assert.equal(seekPercentFromClientX(20 + 400 - 7, bounds), 100);
		assert.equal(seekPercentFromClientX(20 + 200, bounds), 50);
		assert.equal(seekPercentFromClientX(20, bounds), 0);
		assert.equal(seekPercentFromClientX(20 + 400, bounds), 100);
		assert.equal(seekPercentFromClientX(-1000, bounds), 0);
		assert.equal(seekPercentFromClientX(9999, bounds), 100);
		assert.equal(seekPercentFromClientX(50, { left: 0, width: 0 }), 0);
		assert.equal(seekPercentFromClientX(Number.NaN, bounds), 0);
	});

	it('round-trips pointer → value → thumb offset in both directions', () => {
		const bounds = { left: 12, width: 640 };
		for (const percent of [0, 5, 10, 25, 50, 75, 90, 100]) {
			const offset = seekOffsetPx(percent, bounds.width);
			assert.ok(Math.abs(seekPercentFromClientX(bounds.left + offset, bounds) - percent) < 1e-9);
			const pointer = bounds.left + 7 + ((bounds.width - 14) * percent) / 100;
			assert.ok(
				Math.abs(
					seekOffsetPx(seekPercentFromClientX(pointer, bounds), bounds.width) -
						(pointer - bounds.left)
				) < 1e-9
			);
		}
	});

	it('produces a linear clamp-free CSS left value within the 0–100 range', () => {
		assert.equal(seekLeftStyle(0), 'calc(7px + (100% - 14px) * 0)');
		assert.equal(seekLeftStyle(25), 'calc(7px + (100% - 14px) * 0.25)');
		assert.equal(seekLeftStyle(100), 'calc(7px + (100% - 14px) * 1)');
		assert.equal(seekLeftStyle(-5), seekLeftStyle(0));
		assert.equal(seekLeftStyle(150), seekLeftStyle(100));
		assert.equal(seekLeftStyle(Number.NaN), seekLeftStyle(0));
	});
});

describe('precise seek zoom geometry', () => {
	it('engages only after an upward drag and caps at the maximum zoom', () => {
		assert.equal(seekZoomFactorFromDrag(300, 300), 1);
		assert.equal(seekZoomFactorFromDrag(300, 286), 1);
		assert.equal(seekZoomFactorFromDrag(300, 300 - SEEK_ZOOM_THRESHOLD_PX - SEEK_ZOOM_STEP_PX), 2);
		assert.equal(
			seekZoomFactorFromDrag(300, 300 - SEEK_ZOOM_THRESHOLD_PX - SEEK_ZOOM_STEP_PX * 3),
			4
		);
		assert.equal(seekZoomFactorFromDrag(300, -1000), SEEK_ZOOM_MAX);
		assert.equal(seekZoomFactorFromDrag(300, Number.NaN), 1);
	});

	it('maps horizontal drag into a smaller range around the anchor when zoomed', () => {
		const bounds = { left: 20, width: 414 }; // 400 px of usable travel
		assert.equal(seekPercentFromZoomDrag(50, 100, 140, bounds, 4), 52.5);
		assert.equal(seekPercentFromZoomDrag(50, 100, 60, bounds, 4), 47.5);
		assert.equal(seekPercentFromZoomDrag(50, 100, 100, bounds, 8), 50);
		assert.equal(seekPercentFromZoomDrag(99.5, 100, 900, bounds, 4), 100);
		assert.equal(seekPercentFromZoomDrag(0.5, 100, -900, bounds, 4), 0);
		assert.equal(seekPercentFromZoomDrag(50, 100, 140, { left: 0, width: 0 }, 4), 50);
		assert.equal(seekPercentFromZoomDrag(50, 100, 140, bounds, 1), 60);
	});

	it('computes a clamped zoom window around the anchor', () => {
		assert.deepEqual(seekZoomRangePercent(50, 4), { start: 37.5, end: 62.5 });
		assert.deepEqual(seekZoomRangePercent(5, 4), { start: 0, end: 17.5 });
		assert.deepEqual(seekZoomRangePercent(95, 4), { start: 82.5, end: 100 });
		assert.deepEqual(seekZoomRangePercent(50, 1), { start: 0, end: 100 });
		assert.deepEqual(seekZoomRangePercent(50, Number.NaN), { start: 0, end: 100 });
	});
});

describe('seek scale helpers', () => {
	it('clamps percentages and maps non-finite input to zero', () => {
		assert.equal(clampSeekPercent(-5), 0);
		assert.equal(clampSeekPercent(42), 42);
		assert.equal(clampSeekPercent(150), 100);
		assert.equal(clampSeekPercent(Number.NaN), 0);
		assert.equal(clampSeekPercent(Number.POSITIVE_INFINITY), 0);
		assert.equal(seekOffsetPx(-10, 400), SEEK_THUMB_INSET_PX);
		assert.equal(seekOffsetPx(200, 400), SEEK_THUMB_INSET_PX + 400 - SEEK_THUMB_SIZE_PX);
		assert.equal(seekPercentFromClientX(Number.POSITIVE_INFINITY, { left: 0, width: 400 }), 0);
	});

	it('maps time on a duration scale and guards empty scales', () => {
		assert.equal(seekPercentFromPosition(30, 120), 25);
		assert.equal(seekPercentFromPosition(0, 120), 0);
		assert.equal(seekPercentFromPosition(999, 120), 100);
		assert.equal(seekPercentFromPosition(-10, 120), 0);
		assert.equal(seekPercentFromPosition(30, 0), 0);
		assert.equal(seekPercentFromPosition(30, -1), 0);
		assert.equal(seekPercentFromPosition(Number.NaN, 120), 0);
		assert.equal(seekPercentFromPosition(30, Number.NaN), 0);
	});

	it('derives both audioStore seek percents, pinning live streams to 100', () => {
		assert.deepEqual(seekPlaybackPercents({ currentTime: 30, bufferedTime: 60, duration: 120 }), {
			progress: 25,
			buffered: 50
		});
		assert.deepEqual(seekPlaybackPercents({ currentTime: 30, bufferedTime: 60, duration: 0 }), {
			progress: 0,
			buffered: 0
		});
		assert.deepEqual(
			seekPlaybackPercents({ currentTime: 30, bufferedTime: 60, duration: 0, live: true }),
			{ progress: 100, buffered: 100 }
		);
		assert.deepEqual(seekPlaybackPercents({ currentTime: 500, bufferedTime: 70, duration: 120 }), {
			progress: 100,
			buffered: 58.333333333333336
		});
		assert.deepEqual(
			seekPlaybackPercents({
				currentTime: 30,
				bufferedTime: Number.NaN,
				duration: Number.NaN
			}),
			{ progress: 0, buffered: 0 }
		);
	});

	it('centres the tooltip anchor and clamps it to the viewport gutter', () => {
		assert.equal(seekTooltipLeft(200, 100, 500), 150);
		assert.equal(seekTooltipLeft(20, 100, 500), 8);
		assert.equal(seekTooltipLeft(490, 100, 500), 392);
		assert.equal(seekTooltipLeft(300, 0, 500, 8, 240), 180);
		assert.equal(seekTooltipLeft(300, 0, 500), 300);
		assert.equal(seekTooltipLeft(300, 100, 500, 20), 250);
		assert.equal(seekTooltipLeft(Number.NaN, 100, 500), 8);
		assert.equal(seekTooltipLeft(200, 100, 0), 8);
		assert.equal(seekTooltipLeft(0, 100, 500), 8);
	});
});
