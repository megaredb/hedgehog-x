import { htmlAudio } from '$lib/entities/audio';
import { audioStore, calculateNextIndex } from '$lib/features/audio-player';
import { forceOffline } from '$lib/features/client';
import { strings } from '$lib/shared/constants';
import {
	buildTrackKey,
	matchesPreparedNext,
	shouldAutoAdvance,
	shouldRestartForRepeat,
	type PreparedNextTrack
} from '../parts';
import type { AudioProviderRuntime } from './provider-runtime';

/**
 * Next-track warm-up, prepared-track ownership and the end-of-track advance
 * sequence (repeat / auto-advance / offline availability / prepared adoption).
 */
export function createAutoAdvanceController(runtime: AudioProviderRuntime) {
	let preloadAudio: HTMLAudioElement | null = null;
	let preparedNext: PreparedNextTrack | null = null;
	let preparingForKey: string | null = null;

	function clearPreparedNext(revokeBlob = true) {
		if (preparedNext?.createdBlobUrl && revokeBlob) {
			URL.revokeObjectURL(preparedNext.createdBlobUrl);
		}
		preparedNext = null;
		preparingForKey = null;
	}

	function start(): void {
		preloadAudio = new Audio();
		preloadAudio.muted = true;
		preloadAudio.preload = 'none';
	}

	function dispose(): void {
		clearPreparedNext(true);
		if (preloadAudio) {
			preloadAudio.src = '';
			preloadAudio = null;
		}
	}

	function preloadTrackUrl(url: string) {
		if (!preloadAudio || !url || preloadAudio.src === url) return;
		try {
			preloadAudio.removeAttribute('crossorigin');
			preloadAudio.src = url;
			preloadAudio.preload = 'metadata';
			preloadAudio.load();
		} catch {
			if (preloadAudio) preloadAudio.src = '';
		}
	}

	async function prepareNextTrackForAutoAdvance() {
		const currentKey = buildTrackKey(audioStore.currentTrack);
		if (!currentKey) return;
		if (preparedNext?.forTrackKey === currentKey || preparingForKey === currentKey) return;
		preparingForKey = currentKey;
		try {
			const nextCandidate = await audioStore.resolveNextTrackForAutoAdvance();
			if (preparingForKey !== currentKey || buildTrackKey(audioStore.currentTrack) !== currentKey) {
				return;
			}
			if (!nextCandidate || nextCandidate.index === audioStore.currentQueueIndex) {
				return;
			}
			const preparedSource = await htmlAudio.prepareTrackSource({
				url: nextCandidate.track.url,
				id: nextCandidate.track.id,
				versionId: nextCandidate.track.versionId,
				isLiveStream: Boolean(nextCandidate.track.broadcastLive)
			});
			if (preparingForKey !== currentKey || buildTrackKey(audioStore.currentTrack) !== currentKey) {
				if (preparedSource.createdBlobUrl) URL.revokeObjectURL(preparedSource.createdBlobUrl);
				return;
			}
			clearPreparedNext(true);
			preparedNext = {
				forTrackKey: currentKey,
				queueIndex: nextCandidate.index,
				track: nextCandidate.track,
				resolvedUrl: preparedSource.resolvedUrl,
				createdBlobUrl: preparedSource.createdBlobUrl,
				isLocal: preparedSource.isLocal
			};
			preloadTrackUrl(preparedSource.resolvedUrl);
		} catch {
			/* pre-resolve is best-effort; handleEnded still resolves safely */
		} finally {
			if (preparingForKey === currentKey) preparingForKey = null;
		}
	}

	/** The part of `ended` that decides what plays next. */
	async function continueAfterEnded(audio: HTMLAudioElement): Promise<void> {
		const restartCurrentTrack = () => {
			try {
				audio.currentTime = 0;
			} catch {
				/* ignore */
			}
			audioStore.currentTime = 0;
			audioStore.progress = 0;
			audioStore.isLoading = false;
			audioStore.isBuffering = false;
			audioStore.isPlaying = true;
			void htmlAudio.play().catch((err) => {
				audioStore.isPlaying = false;
				if (err instanceof DOMException && err.name === 'NotAllowedError') {
					audioStore.setNotice('Нажмите «Воспроизвести», чтобы продолжить');
				}
			});
		};

		const nextIdx = calculateNextIndex({
			queue: audioStore.queue,
			currentQueueIndex: audioStore.currentQueueIndex,
			shuffleEnabled: audioStore.shuffleEnabled,
			repeatMode: audioStore.repeatMode
		});

		if (
			shouldRestartForRepeat({
				repeatMode: audioStore.repeatMode,
				autoAdvance: audioStore.autoAdvance,
				nextIndex: nextIdx,
				currentQueueIndex: audioStore.currentQueueIndex
			})
		) {
			if (audioStore.currentTrack) {
				clearPreparedNext(true);
				restartCurrentTrack();
				return;
			}
		}

		if (!shouldAutoAdvance(audioStore.autoAdvance, nextIdx)) {
			clearPreparedNext(true);
			audioStore.handleTrackEnd();
			return;
		}

		const currentKey = buildTrackKey(audioStore.currentTrack);
		const nextTrack = audioStore.queue[nextIdx];
		if (!nextTrack) {
			clearPreparedNext(true);
			audioStore.handleTrackEnd();
			return;
		}

		const isOffline =
			forceOffline.enabled || (typeof navigator !== 'undefined' && !navigator.onLine);
		const readyPrepared =
			preparedNext && matchesPreparedNext(preparedNext, currentKey, nextIdx) ? preparedNext : null;

		if (isOffline) {
			const available =
				readyPrepared?.isLocal ||
				(await htmlAudio.isAudioAvailableOffline({
					url: nextTrack.url,
					id: nextTrack.id,
					versionId: nextTrack.versionId
				}));
			if (!available) {
				clearPreparedNext(true);
				audioStore.isLoading = false;
				audioStore.isPlaying = false;
				audioStore.isBuffering = false;
				audioStore.setNotice('Следующая глава не скачана для офлайн-прослушивания');
				return;
			}
		}

		if (readyPrepared) {
			const adopted = readyPrepared;
			preparedNext = null;
			preparingForKey = null;
			runtime.prevTrackKey = buildTrackKey(adopted.track);
			runtime.lastProgressSaveTime = 0;
			runtime.lastBroadcastProgressTime = 0;
			htmlAudio.swapPreparedTrack({
				resolvedUrl: adopted.resolvedUrl,
				createdBlobUrl: adopted.createdBlobUrl,
				startTime: adopted.track.startTime ?? 0,
				isLiveStream: Boolean(adopted.track.broadcastLive)
			});
			audioStore.applyAutoAdvanceTrack(adopted.track, adopted.queueIndex);
			void htmlAudio.play().catch((err) => {
				audioStore.isPlaying = false;
				if (err instanceof DOMException && err.name === 'NotAllowedError') {
					audioStore.setNotice('Нажмите «Воспроизвести», чтобы продолжить следующую главу');
				} else {
					audioStore.setError(
						err instanceof Error ? err.message : strings.player.audioErrorPlayback
					);
				}
			});
			return;
		}

		clearPreparedNext(true);
		audioStore.handleTrackEnd();
	}

	$effect(() => {
		const qLen = audioStore.queue.length; // track reactively
		if (qLen === 0 && preloadAudio) preloadAudio.src = '';
	});

	return {
		start,
		dispose,
		clearPreparedNext,
		prepareNextTrackForAutoAdvance,
		continueAfterEnded
	};
}
