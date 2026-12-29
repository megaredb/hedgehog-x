import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getAvatarMetrics } from '$lib/shared/ui/common/avatar-metrics';

describe('avatar-metrics', () => {
	it('uses the default size for non-finite input and clamps the rest', () => {
		assert.equal(getAvatarMetrics(Number.NaN).diameter, 40);
		assert.equal(getAvatarMetrics(Number.POSITIVE_INFINITY).diameter, 40);
		assert.equal(getAvatarMetrics(1).diameter, 16);
		assert.equal(getAvatarMetrics(400).diameter, 160);
		assert.equal(getAvatarMetrics(40.4).diameter, 40);
	});

	it('switches to the wider premium frame from 56px', () => {
		assert.equal(getAvatarMetrics(55).frameWidth, 2);
		assert.equal(getAvatarMetrics(56).frameWidth, 3);
		assert.equal(getAvatarMetrics(80).frameWidth, 3);
	});

	it('scales badge and fallback typography with the diameter', () => {
		assert.deepEqual(getAvatarMetrics(16), {
			diameter: 16,
			frameWidth: 2,
			badgeSize: 12,
			badgeFontSize: 9,
			fallbackFontSize: 10
		});
		assert.deepEqual(getAvatarMetrics(40), {
			diameter: 40,
			frameWidth: 2,
			badgeSize: 17,
			badgeFontSize: 12,
			fallbackFontSize: 16
		});
		assert.equal(getAvatarMetrics(160).badgeSize, 22);
	});
});
