import { htmlAudio } from '$lib/entities/audio';
import { readBroadcastReplayTrackMeta } from '$lib/entities/broadcast';
import { audioStore } from '$lib/features/audio-player';
import { broadcastProgressSync, historyService, listeningTracker } from '$lib/features/services';
import { strings } from '$lib/shared/constants';
import { buildTrackKey } from '../parts';
import type { AudioProviderRuntime } from './provider-runtime';

/** Loads a new track into the audio element when its identity key changes. */
export function registerTrackLoadEffect(deps: {
	runtime: AudioProviderRuntime;
	clearPreparedNext: (revokeBlob?: boolean) => void;
}): void {
	const { runtime, clearPreparedNext } = deps;

	/** Load new track and play when currentTrack changes */
	$effect(() => {
		const track = audioStore.currentTrack;
		const trackKey = buildTrackKey(track);
		if (!track || trackKey === runtime.prevTrackKey) return;
		clearPreparedNext(true);
		listeningTracker.flush();
		void historyService.flushHistoryQueue();
		void broadcastProgressSync.flush();
		runtime.prevTrackKey = trackKey;

		const audio = htmlAudio.getAudioElement();
		if (!audio) return;

		// Reset progress save timers for new track
		runtime.lastProgressSaveTime = 0;
		runtime.lastBroadcastProgressTime = 0;

		const startTime = track.startTime ?? 0;
		const seq = ++runtime.loadSeq;
		const replayMeta = readBroadcastReplayTrackMeta(track);
		if (replayMeta) audioStore.playbackRate = replayMeta.playbackRate;

		htmlAudio
			.load({
				url: track.url,
				id: track.id,
				versionId: track.versionId,
				startTime,
				isLiveStream: Boolean(track.broadcastLive)
			})
			.then(() => {
				if (seq !== runtime.loadSeq) return;
				audioStore.isLoading = false;
				if (audioStore.isPlaying) {
					return htmlAudio.play().catch((err) => {
						if (seq !== runtime.loadSeq) return;
						audioStore.isPlaying = false;
						if (err instanceof DOMException && err.name === 'NotAllowedError') {
							audioStore.setNotice('Нажмите «Воспроизвести», чтобы продолжить');
							return;
						}
						throw err;
					});
				}
			})
			.catch(() => {
				if (seq !== runtime.loadSeq) return;
				audioStore.isLoading = false;
				audioStore.setError(strings.player.audioErrorLoad);
			});
	});
}
