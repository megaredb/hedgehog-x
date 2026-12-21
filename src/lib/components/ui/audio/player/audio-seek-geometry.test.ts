import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	SEEK_THUMB_INSET_PX,
	SEEK_THUMB_SIZE_PX,
	seekLeftStyle,
	seekOffsetPx,
	seekPercentFromClientX
} from './audio-seek-geometry';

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
