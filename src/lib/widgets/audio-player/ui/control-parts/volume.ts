import { strings } from '$lib/shared/constants';

export const VOLUME_MIN_PERCENT = 0;
export const VOLUME_MAX_PERCENT = 100;
export const VOLUME_STEP_PERCENT = 1;
export const VOLUME_WHEEL_STEP_PERCENT = 5;

export const VOLUME_WHEEL_RANGE = {
	min: VOLUME_MIN_PERCENT,
	max: VOLUME_MAX_PERCENT,
	step: VOLUME_STEP_PERCENT,
	wheelStep: VOLUME_WHEEL_STEP_PERCENT
} as const;

export type VolumeIconKind = 'muted' | 'low' | 'medium' | 'high';

/** Store volume (0..1) → the integer percent shown by the control. */
export function volumePercentFromLevel(level: number): number {
	return Math.round(level * 100);
}

/** Slider percent → the store volume. */
export function volumeLevelFromPercent(percent: number): number {
	return percent / 100;
}

/** Mirrors the four-volume-icon ladder of the volume button. */
export function volumeIconKind(isMuted: boolean, level: number): VolumeIconKind {
	const percent = volumePercentFromLevel(level);
	if (isMuted || level === 0) return 'muted';
	if (percent < 33) return 'low';
	if (percent < 66) return 'medium';
	return 'high';
}

export function volumeValueText(percent: number): string {
	return `${percent}%`;
}

export type VolumeMuteTransition = 'mute' | 'unmute' | null;

/** The slider itself toggles mute when crossing zero. */
export function volumeMuteTransition(percent: number, isMuted: boolean): VolumeMuteTransition {
	if (percent === 0 && !isMuted) return 'mute';
	if (percent > 0 && isMuted) return 'unmute';
	return null;
}

export function volumeAriaLabel(isMuted: boolean): string {
	return isMuted ? strings.player.unmuteAria : strings.player.muteAria;
}

export function volumeTooltipLabel(isMuted: boolean, percent: number): string {
	return isMuted ? strings.player.mutedTooltip : strings.player.volumeTooltip(percent);
}
