import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	applyHomeMediaDrag,
	clampHomeMediaPosition,
	createHomeMediaPositions,
	dragHomeMediaPosition,
	fitVideoToHomeMediaPositions,
	formatHomeMediaPosition,
	getHomeMediaPosition,
	homeMediaFieldName,
	measureHomeMediaDragOverflow,
	resetHomeMediaPositions,
	setHomeMediaPosition
} from './home-media-position';

describe('home media position matrix', () => {
	it('defaults every crop to the center', () => {
		const positions = createHomeMediaPositions();
		for (const media of ['image', 'video'] as const) {
			for (const orientation of ['portrait', 'landscape'] as const) {
				assert.deepEqual(getHomeMediaPosition(positions, media, orientation), { x: 50, y: 50 });
			}
		}
	});

	it('seeds all eight values from book props', () => {
		const positions = createHomeMediaPositions({
			imagePortraitX: 64,
			imagePortraitY: 38,
			imageLandscapeX: 42,
			imageLandscapeY: 58,
			videoPortraitX: 36,
			videoPortraitY: 62,
			videoLandscapeX: 58,
			videoLandscapeY: 44
		});
		assert.deepEqual(getHomeMediaPosition(positions, 'image', 'portrait'), { x: 64, y: 38 });
		assert.deepEqual(getHomeMediaPosition(positions, 'image', 'landscape'), { x: 42, y: 58 });
		assert.deepEqual(getHomeMediaPosition(positions, 'video', 'portrait'), { x: 36, y: 62 });
		assert.deepEqual(getHomeMediaPosition(positions, 'video', 'landscape'), { x: 58, y: 44 });
	});

	it('clamps and rounds positions without mutating the previous matrix', () => {
		const positions = createHomeMediaPositions({ imagePortraitX: 10, imagePortraitY: 20 });
		const next = setHomeMediaPosition(positions, 'image', 'portrait', 150.6, -4);

		assert.deepEqual(getHomeMediaPosition(next, 'image', 'portrait'), { x: 100, y: 0 });
		assert.deepEqual(getHomeMediaPosition(positions, 'image', 'portrait'), { x: 10, y: 20 });
		assert.equal(clampHomeMediaPosition(33.4), 33);
		assert.equal(clampHomeMediaPosition(33.5), 34);
	});

	it('copies image crops onto the video for both orientations', () => {
		const positions = createHomeMediaPositions({
			imagePortraitX: 64,
			imagePortraitY: 38,
			imageLandscapeX: 42,
			imageLandscapeY: 58,
			videoPortraitX: 1,
			videoPortraitY: 2,
			videoLandscapeX: 3,
			videoLandscapeY: 4
		});
		const fitted = fitVideoToHomeMediaPositions(positions);
		assert.deepEqual(getHomeMediaPosition(fitted, 'video', 'portrait'), { x: 64, y: 38 });
		assert.deepEqual(getHomeMediaPosition(fitted, 'video', 'landscape'), { x: 42, y: 58 });
		assert.deepEqual(getHomeMediaPosition(positions, 'video', 'portrait'), { x: 1, y: 2 });
	});

	it('resets all crops to the center', () => {
		const positions = resetHomeMediaPositions();
		assert.deepEqual(positions, createHomeMediaPositions());
	});

	it('formats object-position syntax', () => {
		assert.equal(formatHomeMediaPosition({ x: 64, y: 38 }), '64% 38%');
	});

	it('maps every state value to its existing hidden input name', () => {
		const expected = [
			'homeImagePortraitX',
			'homeImagePortraitY',
			'homeImageLandscapeX',
			'homeImageLandscapeY',
			'homeVideoPortraitX',
			'homeVideoPortraitY',
			'homeVideoLandscapeX',
			'homeVideoLandscapeY'
		];
		const actual = (['image', 'video'] as const).flatMap((media) =>
			(['portrait', 'landscape'] as const).flatMap((orientation) =>
				(['x', 'y'] as const).map((axis) => homeMediaFieldName(media, orientation, axis))
			)
		);
		assert.deepEqual(actual, expected);
	});
});

describe('home media drag calculation', () => {
	it('measures object-cover overflow and rejects missing sizes', () => {
		assert.deepEqual(
			measureHomeMediaDragOverflow({ width: 100, height: 100 }, { width: 200, height: 100 }),
			{
				overflowX: 100,
				overflowY: 0
			}
		);
		assert.deepEqual(
			measureHomeMediaDragOverflow({ width: 100, height: 200 }, { width: 100, height: 300 }),
			{
				overflowX: 0,
				overflowY: 100
			}
		);
		assert.equal(
			measureHomeMediaDragOverflow({ width: 0, height: 100 }, { width: 100, height: 100 }),
			null
		);
		assert.equal(
			measureHomeMediaDragOverflow({ width: 100, height: 100 }, { width: 0, height: 100 }),
			null
		);
	});

	it('moves the crop opposite to the pointer and only along overflowing axes', () => {
		assert.deepEqual(
			dragHomeMediaPosition({ x: 64, y: 38 }, 50, 10, { overflowX: 100, overflowY: 0 }),
			{
				x: 14,
				y: 38
			}
		);
		assert.deepEqual(
			dragHomeMediaPosition({ x: 64, y: 38 }, -50, -20, { overflowX: 100, overflowY: 50 }),
			{
				x: 114,
				y: 78
			}
		);
	});

	it('clamps the dragged crop and keeps other media/orientations intact', () => {
		const positions = createHomeMediaPositions({ imagePortraitX: 64, imagePortraitY: 38 });
		const next = applyHomeMediaDrag(positions, 'image', 'portrait', { x: 64, y: 38 }, -1000, -50, {
			overflowX: 100,
			overflowY: 100
		});
		assert.deepEqual(getHomeMediaPosition(next, 'image', 'portrait'), { x: 100, y: 88 });
		assert.deepEqual(getHomeMediaPosition(next, 'image', 'landscape'), { x: 50, y: 50 });
		assert.deepEqual(getHomeMediaPosition(next, 'video', 'portrait'), { x: 50, y: 50 });
	});
});
