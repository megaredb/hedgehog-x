import { untrack } from 'svelte';
import { htmlAudio } from '$lib/entities/audio';
import { audioStore } from '$lib/features/audio-player';
import {
	clearMediaSession,
	mediaSessionMetadata,
	mediaSessionPlaybackState,
	updateMediaSessionPosition
} from '../parts';
import type { AudioProviderRuntime } from './provider-runtime';
import type { createTimeUpdateHandler } from './time-update';

/**
 * MediaSession metadata + wake lock effects. Registered before `onMount` so
 * the initial Now Playing state and wake lock follow the original provider.
 */
export function registerMediaSessionEffects(runtime: AudioProviderRuntime) {
	let wakeLock: WakeLockSentinel | null = null;

	function syncMediaSessionMetadata(): void {
		if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
		const track = audioStore.currentTrack;
		if (!track) {
			clearMediaSession();
			return;
		}
		const isLive = Boolean(track.broadcastLive) || htmlAudio.isLive(audioStore.duration);
		navigator.mediaSession.metadata = new MediaMetadata(mediaSessionMetadata(track));
		untrack(() =>
			updateMediaSessionPosition(
				audioStore.currentTime,
				audioStore.duration,
				isLive,
				audioStore.playbackRate
			)
		);
		navigator.mediaSession.playbackState = mediaSessionPlaybackState(audioStore.isPlaying);
	}

	$effect(() => {
		if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
		if (runtime.pageHidden) return;
		syncMediaSessionMetadata();
	});

	$effect(() => {
		if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
		if (!audioStore.wakeLockEnabled || !audioStore.isPlaying) {
			void wakeLock?.release().catch(() => {});
			wakeLock = null;
			return;
		}

		let cancelled = false;
		const acquire = () => {
			if (cancelled || !audioStore.wakeLockEnabled || !audioStore.isPlaying) return;
			if (wakeLock && !wakeLock.released) return;
			void navigator.wakeLock
				.request('screen')
				.then((lock) => {
					if (cancelled) return lock.release();
					wakeLock = lock;
				})
				.catch(() => {});
		};
		const onVisibilityChange = () => {
			if (document.visibilityState === 'visible') acquire();
		};

		acquire();
		document.addEventListener('visibilitychange', onVisibilityChange);

		return () => {
			cancelled = true;
			document.removeEventListener('visibilitychange', onVisibilityChange);
			void wakeLock?.release().catch(() => {});
			wakeLock = null;
		};
	});

	return { syncMediaSessionMetadata };
}

/** `audio:seek-end` commits the position immediately instead of waiting 5 s. */
export function registerSeekEndEffect(
	runtime: AudioProviderRuntime,
	timeUpdate: ReturnType<typeof createTimeUpdateHandler>
): void {
	$effect(() => {
		if (typeof window === 'undefined') return;
		const onSeekEnd = () => {
			// Persist the committed position right away without waiting for the
			// next 5-second window. While scrubbing saves are skipped.
			runtime.lastProgressSaveTime = 0;
			timeUpdate.throttledTimeUpdate();
		};
		window.addEventListener('audio:seek-end', onSeekEnd);
		return () => window.removeEventListener('audio:seek-end', onSeekEnd);
	});
}

/**
 * Effects that touch the audio element or UI persistence. Registered after
 * `onMount` (which calls `htmlAudio.init()`), matching the original order.
 */
export function registerProviderSyncEffects(): void {
	/** Sync playback rate to audio element */
	$effect(() => {
		htmlAudio.setPlaybackRate(audioStore.playbackRate);
	});

	/** Sync volume changes */
	$effect(() => {
		htmlAudio.setVolume({ volume: audioStore.volume });
	});

	/** Sync mute changes */
	$effect(() => {
		htmlAudio.setMuted(audioStore.isMuted);
	});

	/** Sleep timer countdown ticker */
	$effect(() => {
		if (!audioStore.sleepTimerEndsAt) return;

		const updateTimer = () => {
			if (!audioStore.sleepTimerEndsAt) return;
			const remaining = Math.max(0, Math.ceil((audioStore.sleepTimerEndsAt - Date.now()) / 1000));
			audioStore.sleepTimerRemainingSec = remaining;

			if (remaining <= 0) {
				audioStore.pause();
				audioStore.cancelSleepTimer();
			}
		};

		updateTimer();
		const interval = setInterval(updateTimer, 1000);

		return () => clearInterval(interval);
	});

	/** Persist state to localStorage */
	$effect(() => {
		// Accessing each field registers it as a dependency
		void [
			audioStore.currentTrack,
			audioStore.queue.length,
			audioStore.volume,
			audioStore.isMuted,
			audioStore.playbackRate,
			audioStore.currentQueueIndex
		];
		audioStore.saveToStorage();
	});

	/** Persist playback position at most every 5 seconds while playing. */
	$effect(() => {
		if (!audioStore.isPlaying) return;
		const interval = setInterval(() => audioStore.saveToStorage(), 5000);
		return () => clearInterval(interval);
	});
}
