import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	VERTICAL_WHEEL_IDLE_MS,
	VERTICAL_WHEEL_THRESHOLD_PX,
	applyVerticalWheelStep,
	createVerticalWheelState,
	resolveVerticalWheelStep
} from '$lib/widgets/audio-player/ui/player/audio-slider-wheel';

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
	it('moves one step per wheel notch and consumes the vertical wheel', () => {
		const up = resolveVerticalWheelStep(createVerticalWheelState(), input({ deltaY: -100 }));
		assert.equal(up.changed, true);
		assert.equal(up.preventDefault, true);
		assert.equal(up.value, 55);
		const down = resolveVerticalWheelStep(createVerticalWheelState(), input({ deltaY: 100 }));
		assert.equal(down.changed, true);
		assert.equal(down.preventDefault, true);
		assert.equal(down.value, 45);
	});

	it('snaps to the slider step and still consumes the wheel at min/max', () => {
		const speed = resolveVerticalWheelStep(
			createVerticalWheelState(),
			input({ value: 125, min: 25, max: 200, step: 5, wheelStep: 5, deltaY: -100 })
		);
		assert.equal(speed.value, 130);
		const top = resolveVerticalWheelStep(
			createVerticalWheelState(),
			input({ value: 200, min: 25, max: 200, step: 5, wheelStep: 5, deltaY: -100 })
		);
		assert.equal(top.changed, false);
		assert.equal(top.preventDefault, true);
		assert.equal(top.value, 200);
		const bottom = resolveVerticalWheelStep(
			createVerticalWheelState(),
			input({ value: 0, deltaY: 100 })
		);
		assert.equal(bottom.changed, false);
		assert.equal(bottom.preventDefault, true);
		assert.equal(bottom.value, 0);
	});

	it('leaves pinch zoom and horizontal trackpad gestures to the browser', () => {
		const state = createVerticalWheelState();
		for (const overrides of [
			{ ctrlKey: true },
			{ metaKey: true },
			{ deltaX: -100, deltaY: 1 },
			{ deltaX: 10, deltaY: 0 }
		]) {
			const r = resolveVerticalWheelStep(state, input(overrides));
			assert.equal(r.changed, false);
			assert.equal(r.preventDefault, false);
			assert.equal(r.value, 50);
		}
	});

	it('accumulates small trackpad deltas without letting the page scroll', () => {
		let state = createVerticalWheelState();
		let now = 1000;
		let last = resolveVerticalWheelStep(
			state,
			input({ deltaY: -(VERTICAL_WHEEL_THRESHOLD_PX - 1), now })
		);
		assert.equal(last.changed, false);
		assert.equal(last.preventDefault, true);
		assert.equal(last.value, 50);
		state = last.state;
		now += 16;
		last = resolveVerticalWheelStep(state, input({ deltaY: -1, now }));
		assert.equal(last.changed, true);
		assert.equal(last.preventDefault, true);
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
		assert.equal(afterPause.changed, false);
		assert.equal(afterPause.preventDefault, true);
		assert.equal(afterPause.value, 50);
		assert.equal(afterPause.state.accumulatedPx, -(VERTICAL_WHEEL_THRESHOLD_PX - 4));
	});

	it('caps one large smooth event to a single adjustment', () => {
		const state = createVerticalWheelState();
		const r = resolveVerticalWheelStep(state, input({ deltaY: -120, deltaMode: 0 }));
		assert.equal(r.changed, true);
		assert.equal(r.value, 55);
		const line = resolveVerticalWheelStep(state, input({ deltaY: 3, deltaMode: 1 }));
		assert.equal(line.changed, true);
		assert.equal(line.value, 45);
	});

	it('applyVerticalWheelStep prevents default for vertical/sub-threshold/boundary wheels only', () => {
		let prevented = 0;
		const changes: number[] = [];
		const event = (overrides: Record<string, unknown> = {}) =>
			({
				deltaX: 0,
				deltaY: -100,
				deltaMode: 0,
				ctrlKey: false,
				metaKey: false,
				preventDefault: () => {
					prevented += 1;
				},
				...overrides
			}) as unknown as WheelEvent;
		const state = createVerticalWheelState();
		const options = {
			value: 50,
			min: 0,
			max: 100,
			step: 1,
			wheelStep: 5,
			onValueChange: (v: number) => changes.push(v)
		};
		applyVerticalWheelStep(event(), state, options);
		assert.equal(prevented, 1);
		assert.deepEqual(changes, [55]);
		applyVerticalWheelStep(event({ deltaY: -1, deltaX: 0 }), createVerticalWheelState(), options);
		assert.equal(prevented, 2);
		assert.deepEqual(changes, [55]);
		applyVerticalWheelStep(event({ deltaY: -100 }), createVerticalWheelState(), {
			...options,
			value: 100
		});
		assert.equal(prevented, 3);
		applyVerticalWheelStep(event({ ctrlKey: true }), createVerticalWheelState(), options);
		applyVerticalWheelStep(event({ deltaX: -100, deltaY: 1 }), createVerticalWheelState(), options);
		assert.equal(prevented, 3);
		assert.deepEqual(changes, [55]);
	});

	it('normalises line and page delta modes into a single notch', () => {
		const page = resolveVerticalWheelStep(
			createVerticalWheelState(),
			input({ deltaY: -1, deltaMode: 2 })
		);
		assert.equal(page.changed, true);
		assert.equal(page.value, 55);
		assert.equal(page.preventDefault, true);
		const line = resolveVerticalWheelStep(
			createVerticalWheelState(),
			input({ deltaY: 1, deltaMode: 1 })
		);
		assert.equal(line.changed, true);
		assert.equal(line.value, 45);
	});

	it('falls back to a 5-unit step and snaps to the slider grid', () => {
		const defaults = resolveVerticalWheelStep(
			createVerticalWheelState(),
			input({ step: undefined, wheelStep: undefined, deltaY: -100 })
		);
		assert.equal(defaults.value, 55);
		const wheelStep = resolveVerticalWheelStep(
			createVerticalWheelState(),
			input({ value: 50, step: 1, wheelStep: 7, deltaY: -100 })
		);
		assert.equal(wheelStep.value, 57);
		const snapped = resolveVerticalWheelStep(
			createVerticalWheelState(),
			input({ value: 52, step: 5, wheelStep: 5, deltaY: -100 })
		);
		assert.equal(snapped.value, 55);
		const rounded = resolveVerticalWheelStep(
			createVerticalWheelState(),
			input({ value: 0, min: 0, max: 1, step: 0.1, wheelStep: 0.3, deltaY: -100 })
		);
		assert.equal(rounded.value, 0.3);
	});

	it('accumulates downward trackpad pixels and keeps the leftover', () => {
		let state = createVerticalWheelState();
		state = resolveVerticalWheelStep(state, input({ deltaY: 20, now: 1000 })).state;
		const down = resolveVerticalWheelStep(state, input({ deltaY: 20, now: 1016 }));
		assert.equal(down.changed, true);
		assert.equal(down.preventDefault, true);
		assert.equal(down.value, 45);
		assert.equal(down.state.accumulatedPx, 4);
	});
});
