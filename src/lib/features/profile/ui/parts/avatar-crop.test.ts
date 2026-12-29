import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	avatarCropBaseScale,
	avatarCropSourceRect,
	clampAvatarCropOffset,
	setAvatarCropZoom
} from './avatar-crop';

describe('avatar crop geometry', () => {
	it('covers the square viewport and clamps pan within the image', () => {
		assert.equal(avatarCropBaseScale(1000, 500, 256), 0.512);
		const point = clampAvatarCropOffset(999, 999, 1000, 500, 256, 1);
		assert.deepEqual(point, { x: 128, y: 0 });
		const other = clampAvatarCropOffset(-999, -999, 1000, 500, 256, 1);
		assert.deepEqual(other, { x: -128, y: 0 });
	});

	it('maps the square crop to the original image and respects pan/zoom', () => {
		const center = avatarCropSourceRect(1000, 500, 256, { zoom: 1, offsetX: 0, offsetY: 0 });
		assert.equal(center.size, 500);
		assert.equal(center.x, 250);
		assert.equal(center.y, 0);
		const panned = avatarCropSourceRect(1000, 500, 256, { zoom: 1, offsetX: 128, offsetY: 0 });
		assert.equal(panned.x, 0);
		const zoomed = avatarCropSourceRect(1000, 500, 256, { zoom: 2, offsetX: 0, offsetY: 0 });
		assert.equal(zoomed.size, 250);
		assert.equal(zoomed.x, 375);
	});

	it('keeps offsets valid when zoom changes and resets zoom to its bounds', () => {
		const zoomed = setAvatarCropZoom({ zoom: 1, offsetX: 128, offsetY: 0 }, 2, 1000, 500, 256);
		assert.equal(zoomed.zoom, 2);
		assert.equal(zoomed.offsetX, 128);
		const reset = setAvatarCropZoom(zoomed, 99, 1000, 500, 256);
		assert.equal(reset.zoom, 3);
		const lower = setAvatarCropZoom(zoomed, 0, 1000, 500, 256);
		assert.equal(lower.zoom, 1);
	});
});
