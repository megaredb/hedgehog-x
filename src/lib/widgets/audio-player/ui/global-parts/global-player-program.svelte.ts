import { untrack } from 'svelte';
import { audioStore } from '$lib/features/audio-player';
import { readBroadcastProgramBar } from '$lib/entities/broadcast';
import type { BroadcastProgressMarker } from '$lib/entities/broadcast';
import {
	mostReplayedChapterKey,
	parseMostReplayedBuckets,
	resolveProgramTime,
	resolveReplaySeekPosition
} from './global-player-model';

export interface GlobalPlayerProgramOptions {
	getPathname: () => string;
}

/**
 * Program bar, host playback sync and most-replayed buckets for the global
 * player. Route access stays behind `getPathname` so the controller only
 * knows the current pathname when the root provides it.
 */
export function createGlobalPlayerProgram(options: GlobalPlayerProgramOptions) {
	let mostReplayedBuckets = $state<number[] | null>(null);
	let showChapterTime = $state(false);
	let lastProgramBarKey: string | null = null;
	let hostWasPlaying: boolean | null = null;
	let hostSeekTimer: ReturnType<typeof setTimeout> | null = null;
	let pendingHostSeek: number | null = null;

	const mostReplayedChapterKeyValue = $derived(mostReplayedChapterKey(audioStore.currentTrack));
	const isLiveBroadcast = $derived(Boolean(audioStore.currentTrack?.broadcastLive));
	const isBroadcastHost = $derived(
		isLiveBroadcast && Boolean(audioStore.currentTrack?.broadcastHost)
	);
	const programBar = $derived(readBroadcastProgramBar(audioStore.currentTrack));
	const hasProgramBar = $derived(Boolean(programBar));
	const programMarkers = $derived.by<BroadcastProgressMarker[]>(() => {
		const raw = audioStore.currentTrack?.broadcastProgressMarkers;
		return Array.isArray(raw) ? (raw as BroadcastProgressMarker[]) : [];
	});
	const isCommunityBroadcast = $derived(audioStore.currentTrack?.broadcastIsCommunity === true);
	const programTime = $derived(
		resolveProgramTime({
			bar: programBar,
			track: audioStore.currentTrack,
			currentTime: audioStore.currentTime,
			replayGap: audioStore.replayGap
		})
	);
	const programDuration = $derived(programBar?.programDurationSeconds ?? 0);
	const programBarKey = $derived(
		programBar ? programBar.broadcastId + ':' + programBar.mode : null
	);

	$effect(() => {
		const key = mostReplayedChapterKeyValue;
		const bar = programBar;
		if (key) {
			const separator = key.lastIndexOf('::');
			const chapterId = key.slice(0, separator);
			const versionId = key.slice(separator + 2);
			const controller = new AbortController();
			mostReplayedBuckets = null;
			void fetch(
				'/api/chapters/' +
					encodeURIComponent(chapterId) +
					'/most-replayed?versionId=' +
					encodeURIComponent(versionId),
				{ signal: controller.signal }
			)
				.then(async (response) => {
					if (!response.ok) return null;
					return (await response.json()) as unknown;
				})
				.then((payload) => {
					if (controller.signal.aborted) return;
					mostReplayedBuckets = parseMostReplayedBuckets(payload);
				})
				.catch(() => {});
			return () => controller.abort();
		}
		// Replay broadcasts use the replay's actual program timeline (pauses, seeks and
		// playback speed included) instead of the source chapter's plain scale.
		if (!bar || bar.mode !== 'replay' || isLiveBroadcast) {
			mostReplayedBuckets = null;
			return;
		}
		const controller = new AbortController();
		mostReplayedBuckets = null;
		void fetch('/api/broadcasts/' + encodeURIComponent(bar.broadcastId) + '/most-replayed', {
			signal: controller.signal
		})
			.then(async (response) => {
				if (!response.ok) return null;
				return (await response.json()) as unknown;
			})
			.then((payload) => {
				if (controller.signal.aborted) return;
				mostReplayedBuckets = parseMostReplayedBuckets(payload);
			})
			.catch(() => {});
		return () => controller.abort();
	});

	$effect(() => {
		const key = programBarKey;
		if (key === lastProgramBarKey) return;
		lastProgramBarKey = key;
		showChapterTime = false;
	});

	$effect(() => {
		const playing = audioStore.isPlaying;
		if (!isBroadcastHost) {
			hostWasPlaying = null;
			return;
		}
		if (hostWasPlaying === null) {
			hostWasPlaying = playing;
			return;
		}
		if (hostWasPlaying !== playing) {
			hostWasPlaying = playing;
			void postHostPlayback(
				playing,
				untrack(() => audioStore.currentTime)
			);
		}
	});

	$effect(() => {
		if (typeof window === 'undefined') return;
		const flushPendingSeek = () => {
			if (hostSeekTimer) {
				clearTimeout(hostSeekTimer);
				hostSeekTimer = null;
			}
			if (pendingHostSeek === null || !isBroadcastHost) return;
			const target = pendingHostSeek;
			pendingHostSeek = null;
			void postHostPlayback(audioStore.isPlaying, target);
		};
		const onSeek = (event: Event) => {
			if (!isBroadcastHost) return;
			const time = (event as CustomEvent<{ time?: number }>).detail?.time;
			if (typeof time !== 'number' || !Number.isFinite(time)) return;
			pendingHostSeek = time;
			if (hostSeekTimer) clearTimeout(hostSeekTimer);
			hostSeekTimer = setTimeout(flushPendingSeek, 120);
		};
		window.addEventListener('audio:user-seek', onSeek);
		window.addEventListener('pagehide', flushPendingSeek);
		return () => {
			window.removeEventListener('audio:user-seek', onSeek);
			window.removeEventListener('pagehide', flushPendingSeek);
			if (hostSeekTimer) {
				clearTimeout(hostSeekTimer);
				hostSeekTimer = null;
			}
		};
	});

	function toggleTimeDisplay() {
		if (!hasProgramBar) return;
		showChapterTime = !showChapterTime;
	}

	function handleProgramBarPreview(programSeconds: number | null) {
		const bar = programBar;
		if (!bar) return;
		window.dispatchEvent(
			new CustomEvent('broadcast:program-preview', {
				detail: {
					broadcastId: bar.broadcastId,
					mode: bar.mode,
					programTimeSeconds: programSeconds
				}
			})
		);
	}

	function handleProgramBarSeek(programSeconds: number) {
		const bar = programBar;
		const track = audioStore.currentTrack;
		if (!bar || !track || !bar.canSeek || typeof window === 'undefined') return;
		const broadcastId = String(track.broadcastId ?? bar.broadcastId);
		window.dispatchEvent(
			new CustomEvent('broadcast:program-seek', {
				detail: { broadcastId, mode: bar.mode, programTimeSeconds: programSeconds }
			})
		);
		if (bar.mode !== 'replay' || options.getPathname() === '/broadcasts/' + broadcastId) return;
		// Outside the broadcast page the page-controller is absent: at least allow a local seek
		// inside the currently loaded replay segment.
		const audioPosition = resolveReplaySeekPosition(bar, track, programSeconds);
		if (audioPosition !== null) audioStore.seek(audioPosition, false);
	}

	async function postHostPlayback(playing: boolean, position?: number) {
		const id = audioStore.currentTrack?.broadcastId;
		if (!isBroadcastHost || typeof id !== 'string') return;
		const targetPosition =
			typeof position === 'number' && Number.isFinite(position) ? position : audioStore.currentTime;
		const clockSkewMs =
			typeof audioStore.currentTrack?.clockSkewMs === 'number' &&
			Number.isFinite(audioStore.currentTrack.clockSkewMs)
				? audioStore.currentTrack.clockSkewMs
				: 0;
		audioStore.updateTrackMetadata({
			broadcastPlaybackPosition: targetPosition,
			broadcastPlaybackUpdatedAt: Date.now() - clockSkewMs,
			broadcastPlaybackPlaying: playing
		});
		try {
			const res = await fetch('/api/broadcasts/' + id + '/host', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				keepalive: true,
				body: JSON.stringify({
					action: 'seek',
					positionSeconds: targetPosition,
					playing
				})
			});
			if (res.ok && typeof window !== 'undefined') {
				const payload = (await res.json().catch(() => null)) as {
					broadcast?: {
						id?: string;
						playbackPositionSeconds?: number | null;
						playbackUpdatedAt?: string | null;
						playbackPlaying?: boolean;
					};
				} | null;
				if (payload?.broadcast) {
					window.dispatchEvent(
						new CustomEvent('broadcast:host-playback', { detail: payload.broadcast })
					);
				}
			}
		} catch {
			// Best effort: the next poll will reconcile the listener side.
		}
	}

	return {
		get mostReplayedBuckets() {
			return mostReplayedBuckets;
		},
		get showChapterTime() {
			return showChapterTime;
		},
		get isBroadcastHost() {
			return isBroadcastHost;
		},
		get isCommunityBroadcast() {
			return isCommunityBroadcast;
		},
		get programBar() {
			return programBar;
		},
		get hasProgramBar() {
			return hasProgramBar;
		},
		get programMarkers() {
			return programMarkers;
		},
		get programTime() {
			return programTime;
		},
		get programDuration() {
			return programDuration;
		},
		toggleTimeDisplay,
		handleProgramBarPreview,
		handleProgramBarSeek
	};
}
