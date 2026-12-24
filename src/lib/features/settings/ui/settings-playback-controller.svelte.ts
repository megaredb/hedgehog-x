import { audioStore } from '$lib/features/audio-player';
import { enqueuePreferencesUpdate } from '$lib/features/services';
import { strings } from '$lib/shared/constants';
import { getStoredReduceMotion, setStoredReduceMotion } from '$lib/shared/settings';
import type { PlaybackRate, SeekStep } from '$lib/features/settings/model/settings-helpers';

export interface SettingsPlaybackControllerDeps {
	showToast: (message: string) => void;
}

/** Audio, playback-rate, motion and wake-lock controls of the settings page. */
export function createSettingsPlaybackController(deps: SettingsPlaybackControllerDeps) {
	let currentSeekStep = $state<SeekStep>(10);
	let currentPlaybackRate = $state<PlaybackRate>(1);
	let autoAdvance = $state(true);
	let reduceMotion = $state(false);
	let wakeLockEnabled = $state(false);
	let wakeLockSupported = $state(false);

	function handleSeekStepSelect(step: SeekStep) {
		currentSeekStep = step;
		audioStore.setSeekStep(step);
		deps.showToast(strings.settings.toastSeekStep(step));
	}

	function handlePlaybackRateSelect(rate: PlaybackRate) {
		currentPlaybackRate = rate;
		audioStore.setDefaultPlaybackRate(rate);
		deps.showToast(strings.settings.toastPlaybackRate(rate));
	}

	function handleAutoAdvanceChange(enabled: boolean) {
		autoAdvance = enabled;
		audioStore.setAutoAdvance(enabled);
		deps.showToast(
			enabled ? strings.settings.toastAutoAdvanceOn : strings.settings.toastAutoAdvanceOff
		);
	}

	function handleReduceMotionChange(enabled: boolean) {
		reduceMotion = enabled;
		setStoredReduceMotion(enabled);
		void enqueuePreferencesUpdate({ reduceMotion: enabled });
		deps.showToast(
			enabled ? strings.settings.toastReduceMotionOn : strings.settings.toastReduceMotionOff
		);
	}

	function handleWakeLockChange(enabled: boolean) {
		wakeLockEnabled = enabled;
		audioStore.setWakeLockEnabled(enabled);
		deps.showToast(enabled ? strings.settings.toastWakeLockOn : strings.settings.toastWakeLockOff);
	}

	function syncControlsFromStore() {
		currentSeekStep = (audioStore.seekStep as SeekStep) || 10;
		currentPlaybackRate = (audioStore.playbackRate as PlaybackRate) || 1;
		autoAdvance = audioStore.autoAdvance;
		reduceMotion = getStoredReduceMotion();
		wakeLockEnabled = audioStore.wakeLockEnabled;
	}

	function init() {
		syncControlsFromStore();
		wakeLockSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
		window.addEventListener('hedgehog:user-data-synced', syncControlsFromStore);
	}

	function destroy() {
		window.removeEventListener('hedgehog:user-data-synced', syncControlsFromStore);
	}

	return {
		get currentSeekStep() {
			return currentSeekStep;
		},
		get currentPlaybackRate() {
			return currentPlaybackRate;
		},
		get autoAdvance() {
			return autoAdvance;
		},
		get reduceMotion() {
			return reduceMotion;
		},
		get wakeLockEnabled() {
			return wakeLockEnabled;
		},
		get wakeLockSupported() {
			return wakeLockSupported;
		},
		handleSeekStepSelect,
		handlePlaybackRateSelect,
		handleAutoAdvanceChange,
		handleReduceMotionChange,
		handleWakeLockChange,
		init,
		destroy
	};
}

export type SettingsPlaybackController = ReturnType<typeof createSettingsPlaybackController>;
