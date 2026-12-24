import { htmlAudio } from '$lib/entities/audio';
import { audioStore } from '$lib/features/audio-player';
import { MAX_ERROR_RETRIES, retryDelayMs } from '../parts';
import type { AudioProviderRuntime } from './provider-runtime';

/** Automatic playback retry with exponential backoff (provider-only). */
export function createAudioRetry(runtime: AudioProviderRuntime) {
	async function retryPlayback(audio: HTMLAudioElement): Promise<boolean> {
		if (runtime.errorRetryCount >= MAX_ERROR_RETRIES) return false;
		const seq = ++runtime.loadSeq;
		runtime.errorRetryCount++;
		const delay = retryDelayMs(runtime.errorRetryCount);
		await new Promise((r) => setTimeout(r, delay));
		if (seq !== runtime.loadSeq) return false;
		if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
		try {
			const currentTime = audio.currentTime;
			const wasPlaying = !audio.paused;
			const track = audioStore.currentTrack;
			if (track) {
				await htmlAudio.load({
					url: track.url,
					id: track.id,
					versionId: track.versionId,
					startTime: currentTime
				});
				if (seq !== runtime.loadSeq) return false;
				if (wasPlaying) await htmlAudio.play();
			}
			return true;
		} catch {
			return false;
		}
	}

	return { retryPlayback };
}
