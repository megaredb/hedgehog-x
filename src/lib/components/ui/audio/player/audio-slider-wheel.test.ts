import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	VERTICAL_WHEEL_IDLE_MS,
	VERTICAL_WHEEL_THRESHOLD_PX,
	createVerticalWheelState,
	resolveVerticalWheelStep
} from './audio-slider-wheel';

function input(overrides: Partial<Parameters<typeof resolveVerticalWheelStep>[1]> = {}) {
	return {
		value: 50,
		min: 0,
		max: 100,
		step: 1,
		wheelStep: 5,
		deltaX: 0,
		deltaY: -100,
		deltaMode: 0,
		ctrlKey: false,
		metaKey: false,
		now: 1000,
		...overrides
	};
}

describe('vertical slider wheel control', () => {
	it('moves one step per wheel notch in the wheel direction', () => {
		const up = resolveVerticalWheelStep(createVerticalWheelState(), input({ deltaY: -100 }));
		assert.equal(up.handled, true);
		assert.equal(up.value, 55);
		const down = resolveVerticalWheelStep(createVerticalWheelState(), input({ deltaY: 100 }));
		assert.equal(down.handled, true);
		assert.equal(down.value, 45);
	});

	it('snaps to the slider step and clamps to its range', () => {
		const speed = resolveVerticalWheelStep(
			createVerticalWheelState(),
			input({ value: 125, min: 25, max: 200, step: 5, wheelStep: 5, deltaY: -100 })
		);
		assert.equal(speed.value, 130);
		const top = resolveVerticalWheelStep(
			createVerticalWheelState(),
			input({ value: 200, min: 25, max: 200, step: 5, wheelStep: 5, deltaY: -100 })
		);
		assert.equal(top.handled, false);
		assert.equal(top.value, 200);
		const bottom = resolveVerticalWheelStep(
			createVerticalWheelState(),
			input({ value: 0, deltaY: 100 })
		);
		assert.equal(bottom.handled, false);
		assert.equal(bottom.value, 0);
	});

	it('ignores pinch zoom and horizontal trackpad gestures', () => {
		const state = createVerticalWheelState();
		assert.equal(resolveVerticalWheelStep(state, input({ ctrlKey: true })).handled, false);
		assert.equal(resolveVerticalWheelStep(state, input({ metaKey: true })).handled, false);
		assert.equal(
			resolveVerticalWheelStep(state, input({ deltaX: -100, deltaY: 1 })).handled,
			false
		);
	});

	it('accumulates small trackpad deltas before changing the value', () => {
		let state = createVerticalWheelState();
		let now = 1000;
		let last = resolveVerticalWheelStep(
			state,
			input({ deltaY: -(VERTICAL_WHEEL_THRESHOLD_PX - 1), now })
		);
		assert.equal(last.handled, false);
		assert.equal(last.value, 50);
		state = last.state;
		now += 16;
		last = resolveVerticalWheelStep(state, input({ deltaY: -1, now }));
		assert.equal(last.handled, true);
		assert.equal(last.value, 55);
		assert.equal(last.state.accumulatedPx, 0);
	});

	it('resets an unfinished trackpad gesture after a short idle pause', () => {
		let state = createVerticalWheelState();
		state = resolveVerticalWheelStep(
			state,
			input({ deltaY: -(VERTICAL_WHEEL_THRESHOLD_PX - 4), now: 1000 })
		).state;
		const afterPause = resolveVerticalWheelStep(
			state,
			input({ deltaY: -(VERTICAL_WHEEL_THRESHOLD_PX - 4), now: 1000 + VERTICAL_WHEEL_IDLE_MS + 1 })
		);
		assert.equal(afterPause.handled, false);
		assert.equal(afterPause.value, 50);
		assert.equal(afterPause.state.accumulatedPx, -(VERTICAL_WHEEL_THRESHOLD_PX - 4));
	});

	it('caps one large smooth event to a single adjustment', () => {
		const state = createVerticalWheelState();
		const r = resolveVerticalWheelStep(state, input({ deltaY: -120, deltaMode: 0 }));
		assert.equal(r.handled, true);
		assert.equal(r.value, 55);
		const line = resolveVerticalWheelStep(state, input({ deltaY: 3, deltaMode: 1 }));
		assert.equal(line.handled, true);
		assert.equal(line.value, 45);
	});
});
