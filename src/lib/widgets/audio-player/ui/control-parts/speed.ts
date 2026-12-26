export const SPEED_MIN_PERCENT = 25;
export const SPEED_MAX_PERCENT = 200;
export const SPEED_STEP_PERCENT = 5;
export const SPEED_WHEEL_STEP_PERCENT = 5;
export const DEFAULT_SPEED_PERCENT = 100;

export const SPEED_WHEEL_RANGE = {
	min: SPEED_MIN_PERCENT,
	max: SPEED_MAX_PERCENT,
	step: SPEED_STEP_PERCENT,
	wheelStep: SPEED_WHEEL_STEP_PERCENT
} as const;

/** Playback rate (0.25..2) → the integer percent shown by the speed control. */
export function speedPercentFromRate(rate: number): number {
	return Math.round(rate * 100);
}

export function playbackRateFromSpeedPercent(percent: number): number {
	return percent / 100;
}

export function isDefaultSpeedPercent(percent: number): boolean {
	return percent === DEFAULT_SPEED_PERCENT;
}

export function speedValueText(percent: number): string {
	return `${percent}%`;
}

/** Compact rate label for the speed trigger: 1.25x, 1.2x, 0.5x. */
export function speedRateText(rate: number): string {
	return `${Number(rate.toFixed(2))}x`;
}
