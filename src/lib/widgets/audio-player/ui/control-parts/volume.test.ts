import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	VOLUME_MAX_PERCENT,
	VOLUME_MIN_PERCENT,
	VOLUME_WHEEL_RANGE,
	volumeAriaLabel,
	volumeIconKind,
	volumeLevelFromPercent,
	volumeMuteTransition,
	volumePercentFromLevel,
	volumeTooltipLabel,
	volumeValueText
} from './volume';

describe('audio player volume helpers', () => {
	it('converts between store level and slider percent', () => {
		assert.equal(volumePercentFromLevel(0), 0);
		assert.equal(volumePercentFromLevel(0.42), 42);
		assert.equal(volumePercentFromLevel(1), 100);
		assert.equal(volumeLevelFromPercent(42), 0.42);
		assert.equal(volumeLevelFromPercent(100), 1);
		assert.equal(VOLUME_MIN_PERCENT, 0);
		assert.equal(VOLUME_MAX_PERCENT, 100);
		assert.deepEqual(VOLUME_WHEEL_RANGE, { min: 0, max: 100, step: 1, wheelStep: 5 });
	});

	it('keeps the four-icon ladder and its boundaries', () => {
		assert.equal(volumeIconKind(true, 0.8), 'muted');
		assert.equal(volumeIconKind(false, 0), 'muted');
		assert.equal(volumeIconKind(false, 0.1), 'low');
		assert.equal(volumeIconKind(false, 0.32), 'low');
		assert.equal(volumeIconKind(false, 0.33), 'medium');
		assert.equal(volumeIconKind(false, 0.65), 'medium');
		assert.equal(volumeIconKind(false, 0.66), 'high');
		assert.equal(volumeIconKind(false, 1), 'high');
	});

	it('toggles mute only when crossing zero', () => {
		assert.equal(volumeMuteTransition(0, false), 'mute');
		assert.equal(volumeMuteTransition(0, true), null);
		assert.equal(volumeMuteTransition(1, true), 'unmute');
		assert.equal(volumeMuteTransition(42, false), null);
		assert.equal(volumeMuteTransition(100, true), 'unmute');
	});

	it('builds the percentage text and aria labels', () => {
		assert.equal(volumeValueText(0), '0%');
		assert.equal(volumeValueText(42), '42%');
		assert.equal(volumeAriaLabel(false), 'Выключить звук');
		assert.equal(volumeAriaLabel(true), 'Включить звук');
		assert.equal(volumeTooltipLabel(false, 42), 'Громк. 42%');
		assert.equal(volumeTooltipLabel(true, 42), 'Беззвуч.');
	});
});
