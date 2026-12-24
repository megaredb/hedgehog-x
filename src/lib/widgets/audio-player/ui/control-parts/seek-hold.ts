export const SEEK_HOLD_DELAY_MS = 280;
export const SEEK_HOLD_PLAYBACK_RATE = 2;
export const SEEK_HOLD_CLICK_GUARD_MS = 800;
export const SEEK_HOLD_RELEASE_CLICK_GUARD_MS = 500;

export interface SeekHoldHost {
	canEngage: () => boolean;
	now: () => number;
	schedule: (callback: () => void, delayMs: number) => unknown;
	cancel: (handle: unknown) => void;
	getPlaybackRate: () => number;
	setPlaybackRate: (rate: number) => void;
	isPlaying: () => boolean;
	play: () => void;
	pause: () => void;
}

export interface SeekHoldController {
	pointerDown: () => void;
	release: () => void;
	dispose: () => void;
	isClickIgnored: () => boolean;
}

/**
 * Long-press fast-forward: after a 280 ms hold play at 2× (starting playback if needed),
 * restore the previous rate on release and swallow the click that belongs to the hold.
 * All timing/audio access is injected so the state machine stays unit-testable.
 */
export function createSeekHold(host: SeekHoldHost): SeekHoldController {
	let timer: unknown = null;
	let holdRate: number | null = null;
	let holdWasPlaying = false;
	let ignoreClickUntil = 0;

	function clearTimer() {
		if (timer !== null) {
			host.cancel(timer);
			timer = null;
		}
	}

	function finishHold() {
		clearTimer();
		if (holdRate === null) return;
		host.setPlaybackRate(holdRate);
		holdRate = null;
		if (!holdWasPlaying && host.isPlaying()) host.pause();
		ignoreClickUntil = host.now() + SEEK_HOLD_RELEASE_CLICK_GUARD_MS;
	}

	function pointerDown() {
		if (timer !== null || holdRate !== null || !host.canEngage()) return;
		timer = host.schedule(() => {
			timer = null;
			if (!host.canEngage()) return;
			holdRate = host.getPlaybackRate();
			holdWasPlaying = host.isPlaying();
			host.setPlaybackRate(SEEK_HOLD_PLAYBACK_RATE);
			if (!holdWasPlaying) host.play();
			ignoreClickUntil = host.now() + SEEK_HOLD_CLICK_GUARD_MS;
		}, SEEK_HOLD_DELAY_MS);
	}

	return {
		pointerDown,
		release: finishHold,
		dispose: finishHold,
		isClickIgnored: () => host.now() < ignoreClickUntil
	};
}
