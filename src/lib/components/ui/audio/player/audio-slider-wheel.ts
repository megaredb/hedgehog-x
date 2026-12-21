/**
 * Wheel control for the volume/speed popovers.
 *
 * The handler is attached to the whole visible popover, not only to the narrow
 * slider: any vertical wheel inside an open popover belongs to its slider, so
 * `preventDefault()` is always called — including min/max boundaries and
 * sub-threshold trackpad deltas — and the page behind cannot scroll. Ctrl/meta
 * (pinch zoom) and horizontal gestures are left to the browser. A mouse-wheel
 * notch (or non-pixel delta) moves one fixed step; smooth trackpads accumulate
 * pixels until a threshold so a light two-finger scroll does not flick the value.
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
	/** True when the value actually changed and should be applied. */
	changed: boolean;
	/** True for a vertical wheel gesture owned by the open popover. */
	preventDefault: boolean;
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
	const ignored = (): VerticalWheelOutcome => ({
		value: input.value,
		changed: false,
		preventDefault: false,
		state: { accumulatedPx: 0, lastEventAt: input.now }
	});
	if (input.ctrlKey || input.metaKey) return ignored();
	const deltaX = input.deltaX ?? 0;
	if (!Number.isFinite(input.deltaY) || input.deltaY === 0) return ignored();
	if (Math.abs(deltaX) > Math.abs(input.deltaY)) return ignored();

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
				changed: false,
				preventDefault: true,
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
		// At the boundary the wheel is still consumed by the open popover.
		return {
			value: input.value,
			changed: false,
			preventDefault: true,
			state: { accumulatedPx: 0, lastEventAt: input.now }
		};
	}
	return {
		value: next,
		changed: true,
		preventDefault: true,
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

/** Applies a DOM WheelEvent to an open popover; prevents page scroll for vertical wheels. */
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
	if (outcome.preventDefault) event.preventDefault();
	if (outcome.changed) options.onValueChange(outcome.value);
}
