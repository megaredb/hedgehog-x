/**
 * Wheel control for the vertical volume/speed sliders.
 *
 * Only the 16px-wide slider itself listens for wheel events. A mouse-wheel notch
 * (or non-pixel delta) moves exactly one fixed step. Smooth trackpads accumulate
 * pixels until a threshold is crossed, so a light two-finger scroll does not
 * flick the value. We only preventDefault when the value actually changes; at
 * the min/max boundary and for sub-threshold events the page keeps scrolling.
 */
export interface VerticalWheelState {
	accumulatedPx: number;
	lastEventAt: number;
}

export interface VerticalWheelInput {
	value: number;
	min: number;
	max: number;
	/** Slider step used to snap the result. */
	step?: number;
	/** Value change per wheel step; defaults to `step` or 5. */
	wheelStep?: number;
	deltaX?: number;
	deltaY: number;
	deltaMode?: number;
	ctrlKey?: boolean;
	metaKey?: boolean;
	now: number;
}

export interface VerticalWheelOutcome {
	value: number;
	handled: boolean;
	state: VerticalWheelState;
}

export const VERTICAL_WHEEL_IDLE_MS = 180;
export const VERTICAL_WHEEL_THRESHOLD_PX = 36;
export const VERTICAL_WHEEL_DISCRETE_DELTA_PX = 40;
export const VERTICAL_WHEEL_MAX_STEPS_PER_EVENT = 3;

export function createVerticalWheelState(): VerticalWheelState {
	return { accumulatedPx: 0, lastEventAt: 0 };
}

function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

function snapWheelValue(
	value: number,
	min: number,
	max: number,
	step: number | undefined,
	wheelStep: number | undefined,
	direction: 1 | -1,
	count: number
): number {
	const fallbackStep = Number.isFinite(step) && (step ?? 0) > 0 ? (step as number) : 5;
	const unit =
		Number.isFinite(wheelStep) && (wheelStep ?? 0) > 0 ? (wheelStep as number) : fallbackStep;
	const raw = clamp(value + direction * unit * count, min, max);
	// Snap to the slider's own grid so the visual thumb and value stay in sync.
	const snapped = min + Math.round((raw - min) / fallbackStep) * fallbackStep;
	return Math.round(clamp(snapped, min, max) * 1000) / 1000;
}

export function resolveVerticalWheelStep(
	previous: VerticalWheelState,
	input: VerticalWheelInput
): VerticalWheelOutcome {
	const idle = (): VerticalWheelOutcome => ({
		value: input.value,
		handled: false,
		state: { accumulatedPx: 0, lastEventAt: input.now }
	});
	if (input.ctrlKey || input.metaKey) return idle();
	const deltaX = input.deltaX ?? 0;
	if (!Number.isFinite(input.deltaY) || input.deltaY === 0) return idle();
	if (Math.abs(deltaX) > Math.abs(input.deltaY)) return idle();

	const deltaMode = input.deltaMode ?? 0;
	const pixels =
		deltaMode === 1 ? input.deltaY * 16 : deltaMode === 2 ? input.deltaY * 100 : input.deltaY;
	const isDiscrete = deltaMode !== 0 || Math.abs(pixels) >= VERTICAL_WHEEL_DISCRETE_DELTA_PX;
	let accumulatedPx =
		input.now - previous.lastEventAt > VERTICAL_WHEEL_IDLE_MS ? 0 : previous.accumulatedPx;
	let direction: 1 | -1;
	let count: number;
	if (isDiscrete) {
		// Wheel up (negative deltaY) raises the value, as dragging the thumb up does.
		direction = pixels < 0 ? 1 : -1;
		count = 1;
		accumulatedPx = 0;
	} else {
		accumulatedPx += pixels;
		const totalSteps = Math.trunc(Math.abs(accumulatedPx) / VERTICAL_WHEEL_THRESHOLD_PX);
		if (totalSteps === 0) {
			return {
				value: input.value,
				handled: false,
				state: { accumulatedPx, lastEventAt: input.now }
			};
		}
		count = Math.min(VERTICAL_WHEEL_MAX_STEPS_PER_EVENT, totalSteps);
		direction = accumulatedPx < 0 ? 1 : -1;
		const consumed = count * VERTICAL_WHEEL_THRESHOLD_PX * Math.sign(accumulatedPx);
		accumulatedPx = Math.abs(accumulatedPx - consumed) < 1e-9 ? 0 : accumulatedPx - consumed;
	}

	const next = snapWheelValue(
		input.value,
		input.min,
		input.max,
		input.step,
		input.wheelStep,
		direction,
		count
	);
	if (next === input.value) {
		// At the boundary: let the page scroll instead of swallowing the wheel.
		return {
			value: input.value,
			handled: false,
			state: { accumulatedPx: 0, lastEventAt: input.now }
		};
	}
	return {
		value: next,
		handled: true,
		state: { accumulatedPx, lastEventAt: input.now }
	};
}

export interface VerticalWheelHandlerOptions {
	value: number;
	min: number;
	max: number;
	step?: number;
	wheelStep?: number;
	onValueChange: (value: number) => void;
}

/** Applies a DOM WheelEvent to a vertical slider; prevents page scroll only when handled. */
export function applyVerticalWheelStep(
	event: WheelEvent,
	state: VerticalWheelState,
	options: VerticalWheelHandlerOptions
): void {
	const outcome = resolveVerticalWheelStep(state, {
		value: options.value,
		min: options.min,
		max: options.max,
		step: options.step,
		wheelStep: options.wheelStep,
		deltaX: event.deltaX,
		deltaY: event.deltaY,
		deltaMode: event.deltaMode,
		ctrlKey: event.ctrlKey,
		metaKey: event.metaKey,
		now: typeof performance !== 'undefined' ? performance.now() : Date.now()
	});
	state.accumulatedPx = outcome.state.accumulatedPx;
	state.lastEventAt = outcome.state.lastEventAt;
	if (!outcome.handled) return;
	event.preventDefault();
	options.onValueChange(outcome.value);
}
