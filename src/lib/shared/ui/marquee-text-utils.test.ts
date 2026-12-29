import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	MARQUEE_OVERFLOW_THRESHOLD,
	marqueeDurationSeconds,
	measureMarquee
} from '$lib/shared/ui/marquee-text-utils';

describe('marquee-text-utils', () => {
	it('measures only content that actually overflows', () => {
		assert.deepEqual(measureMarquee(180, 220), { distance: 0, overflow: false });
		assert.deepEqual(measureMarquee(224, 220), {
			distance: MARQUEE_OVERFLOW_THRESHOLD,
			overflow: false
		});
		assert.deepEqual(measureMarquee(225, 220), { distance: 5, overflow: true });
		assert.deepEqual(measureMarquee(480, 220), { distance: 260, overflow: true });
	});

	it('scales scroll duration with distance inside readable bounds', () => {
		assert.equal(marqueeDurationSeconds(0), 0);
		assert.equal(marqueeDurationSeconds(30), 6);
		assert.equal(marqueeDurationSeconds(300), 13);
		assert.equal(marqueeDurationSeconds(5000), 24);
	});
});
