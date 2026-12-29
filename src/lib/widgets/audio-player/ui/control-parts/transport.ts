import { strings } from '$lib/shared/constants';

export const DEFAULT_SEEK_STEP_SECONDS = 10;

/** `seekStep || 10` — zero and unset values keep the default step. */
export function resolveSeekStep(seekStep: number): number {
	return seekStep || DEFAULT_SEEK_STEP_SECONDS;
}

export function rewindTarget(currentTime: number, seekStep: number): number {
	return Math.max(currentTime - resolveSeekStep(seekStep), 0);
}

export function fastForwardTarget(currentTime: number, duration: number, seekStep: number): number {
	return Math.min(currentTime + resolveSeekStep(seekStep), duration);
}

export interface SeekButtonState {
	hasTrack: boolean;
	isLive: boolean;
	currentTime: number;
	duration: number;
}

export function isRewindDisabled(state: SeekButtonState): boolean {
	return !state.hasTrack || state.currentTime <= 0 || state.isLive;
}

export function isFastForwardDisabled(state: SeekButtonState): boolean {
	if (!state.hasTrack || state.isLive) return true;
	return state.duration > 0 && state.currentTime >= state.duration;
}

export function seekButtonLabel(direction: 'rewind' | 'fast-forward', isLive: boolean): string {
	if (isLive) return strings.player.unavailableInLive;
	return direction === 'rewind' ? strings.player.rewind : strings.player.fastForward;
}

export interface PlayButtonState {
	hasTrack: boolean;
	isPlaying: boolean;
	isLoading: boolean;
	isBuffering: boolean;
}

export interface PlayButtonModel {
	disabled: boolean;
	showSpinner: boolean;
	label: string;
}

export function playButtonModel(state: PlayButtonState): PlayButtonModel {
	const showSpinner = state.isLoading || state.isBuffering;
	return {
		disabled: !state.hasTrack,
		showSpinner,
		label: showSpinner
			? strings.profile.loadingEllipsis
			: state.isPlaying
				? strings.player.pause
				: strings.player.play
	};
}

export interface SkipForwardState {
	hasTrack: boolean;
	queueIndex: number;
	queueLength: number;
	repeatMode: string;
}

export function isSkipForwardDisabled(state: SkipForwardState): boolean {
	return (
		!state.hasTrack || (state.queueIndex === state.queueLength - 1 && state.repeatMode !== 'all')
	);
}
