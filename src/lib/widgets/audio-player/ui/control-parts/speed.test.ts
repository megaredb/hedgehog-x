import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	DEFAULT_SPEED_PERCENT,
	SPEED_MAX_PERCENT,
	SPEED_MIN_PERCENT,
	SPEED_STEP_PERCENT,
	SPEED_WHEEL_RANGE,
	SPEED_WHEEL_STEP_PERCENT,
	isDefaultSpeedPercent,
	playbackRateFromSpeedPercent,
	speedPercentFromRate,
	speedRateText,
	speedValueText
} from './speed';

describe('audio player speed helpers', () => {
	it('converts playback rate to the integer slider percent and back', () => {
		assert.equal(speedPercentFromRate(0.25), 25);
		assert.equal(speedPercentFromRate(1), 100);
		assert.equal(speedPercentFromRate(1.25), 125);
		assert.equal(speedPercentFromRate(2), 200);
		assert.equal(speedPercentFromRate(1.333), 133);
		assert.equal(playbackRateFromSpeedPercent(125), 1.25);
		assert.equal(playbackRateFromSpeedPercent(25), 0.25);
		assert.equal(playbackRateFromSpeedPercent(200), 2);
	});

	it('exposes the slider/wheel range and the 100% default', () => {
		assert.equal(SPEED_MIN_PERCENT, 25);
		assert.equal(SPEED_MAX_PERCENT, 200);
		assert.equal(SPEED_STEP_PERCENT, 5);
		assert.equal(SPEED_WHEEL_STEP_PERCENT, 5);
		assert.deepEqual(SPEED_WHEEL_RANGE, { min: 25, max: 200, step: 5, wheelStep: 5 });
		assert.equal(DEFAULT_SPEED_PERCENT, 100);
		assert.equal(isDefaultSpeedPercent(100), true);
		assert.equal(isDefaultSpeedPercent(95), false);
		assert.equal(speedValueText(125), '125%');
		assert.equal(speedRateText(1.25), '1.25x');
		assert.equal(speedRateText(1.2), '1.2x');
		assert.equal(speedRateText(0.5), '0.5x');
		assert.equal(speedRateText(1.333), '1.33x');
	});
});
