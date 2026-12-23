<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import type { Snippet } from 'svelte';
	import { htmlAudio } from '$lib/html-audio.js';
	import type { Track } from '$lib/html-audio.js';
	import { audioStore, calculateNextIndex } from '$lib/audio-store.svelte.js';
	import { db } from '$lib/client/db';
	import { progressSync } from '$lib/client/services/progressSync.svelte.js';
	import { historyService } from '$lib/client/services/historyService.svelte.js';
	import { audioVersionKey, broadcastProgressKey } from '$lib/audio-version';
	import { listeningTracker } from '$lib/client/services/listeningTracker.svelte.js';
	import { broadcastProgressSync } from '$lib/client/services/broadcastProgressSync';
	import { forceOffline } from '$lib/client/force-offline.svelte';
	import { resolveMediaUrl } from '$lib/utils/mirror';
	import {
		broadcastReplayProgramTimeFromAudio,
		readBroadcastReplayTrackMeta,
		type BroadcastReplayTrackMeta
	} from '$lib/broadcasts/replay';
	import { normalizeBroadcastPlaybackRate } from '$lib/broadcasts/domain';
	import { strings } from '$lib/constants/strings';

	interface Props {
		tracks?: Track[];
		children: Snippet;
	}

	let { tracks = [], children }: Props = $props();

	// ─── Constants ─────────────────────────────────────────────────────────────
	const MAX_ERROR_RETRIES = 3;
	const ERROR_RETRY_DELAY = 1000;
	const THROTTLE_INTERVAL = 100;
	const MIN_UPDATE_THRESHOLD = 0.5;

	// ─── Non-reactive refs (no $state — mutations must not trigger re-renders) ──
	let preloadAudio: HTMLAudioElement | null = null;
	let errorRetryCount = 0;
	let lastUpdateTime = 0;
	let prevTrackKey: string | null = null;
	let loadSeq = 0;
	let lastProgressSaveTime = 0;
	let lastBroadcastProgressTime = 0;
	const PROGRESS_SAVE_INTERVAL = 5000; // save progress every 5 seconds
	let wakeLock: WakeLockSentinel | null = null;
	let lastMediaSessionUpdate = 0;

	type PreparedNextTrack = {
		forTrackKey: string;
		queueIndex: number;
		track: Track;
		resolvedUrl: string;
		createdBlobUrl: string | null;
		isLocal: boolean;
	};
	let preparedNext: PreparedNextTrack | null = null;
	let preparingForKey: string | null = null;

	function buildTrackKey(track: Track | null | undefined): string | null {
		if (!track) return null;
		const version = typeof track.versionId === 'string' ? track.versionId : 'default';
		const broadcast = typeof track.broadcastId === 'string' ? track.broadcastId : '';
		const clip =
			track.clipPreview === true ? `::clip:${track.clipStart ?? ''}:${track.clipEnd ?? ''}` : '';
		return `${track.id ?? ''}::${version}::${broadcast}${clip}`;
	}

	function clearPreparedNext(revokeBlob = true) {
		if (preparedNext?.createdBlobUrl && revokeBlob) {
			URL.revokeObjectURL(preparedNext.createdBlobUrl);
		}
		preparedNext = null;
		preparingForKey = null;
	}

	function updateMediaSessionPosition(currentTime: number, duration: number, isLive: boolean) {
		if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
		if (typeof navigator.mediaSession.setPositionState !== 'function') return;
		if (isLive || !Number.isFinite(duration) || duration <= 0) return;
		const pos = Math.max(0, Math.min(currentTime, duration));
		if (!Number.isFinite(pos)) return;
		try {
			navigator.mediaSession.setPositionState({
				duration,
				playbackRate: audioStore.playbackRate || 1,
				position: pos
			});
		} catch {
			/* ignore unsupported platform state */
		}
	}

	let pageHidden = false;

	function clearMediaSession(): void {
		if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
		try {
			navigator.mediaSession.metadata = null;
			navigator.mediaSession.playbackState = 'none';
			navigator.mediaSession.setPositionState?.();
		} catch {
			/* Older WebKit has no position state reset support. */
		}
	}

	function syncMediaSessionMetadata(): void {
		if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
		const track = audioStore.currentTrack;
		if (!track) {
			clearMediaSession();
			return;
		}
		const isLive = Boolean(track.broadcastLive) || htmlAudio.isLive(audioStore.duration);
		const artwork = track.artwork
			? [{ src: resolveMediaUrl(track.artwork), sizes: '512x512', type: 'image/webp' }]
			: [];
		navigator.mediaSession.metadata = new MediaMetadata({
			title: track.title || strings.common.appName,
			artist: track.artist || 'HEDGEHOG.INC',
			album: track.album || '',
			artwork
		});
		untrack(() => updateMediaSessionPosition(audioStore.currentTime, audioStore.duration, isLive));
		navigator.mediaSession.playbackState = audioStore.isPlaying ? 'playing' : 'paused';
	}

	$effect(() => {
		if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
		if (pageHidden) return;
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

	// ─── Sync tracks prop → store ───────────────────────────────────────────────
	$effect(() => {
		if (!tracks || tracks.length === 0) return;
		const q = audioStore.queue;
		const changed =
			q.length === 0 || q.length !== tracks.length || q.some((t, i) => t.id !== tracks[i]?.id);
		if (changed) {
			audioStore.queue = tracks;
			if (!audioStore.currentTrack) audioStore.currentTrack = tracks[0] ?? null;
			if (audioStore.currentQueueIndex === -1) audioStore.currentQueueIndex = 0;
		}
	});

	// ─── Helpers ────────────────────────────────────────────────────────────────
	function forceTimeUpdate() {
		const audio = htmlAudio.getAudioElement();
		if (!audio) return;
		audioStore.syncTime(
			audio.currentTime,
			audio.duration > 0 ? audio.duration : audioStore.duration
		);
		lastUpdateTime = Date.now();
	}

	function throttledTimeUpdate() {
		const now = Date.now();
		if (now - lastUpdateTime < THROTTLE_INTERVAL) return;
		lastUpdateTime = now;
		const audio = htmlAudio.getAudioElement();
		if (!audio) return;
		const replayMeta = readBroadcastReplayTrackMeta(audioStore.currentTrack);
		if (audioStore.clipEnd !== null && audio.currentTime >= audioStore.clipEnd) {
			const end = audioStore.clipEnd;
			const start = audioStore.clipStart;
			audioStore.clearClipRange();
			audioStore.pause();
			audioStore.seek(start ?? end ?? 0, false);
			return;
		}
		if (
			replayMeta &&
			!audioStore.replayGap &&
			audioStore.isPlaying &&
			audio.currentTime >= replayMeta.audioEndSeconds - 0.05
		) {
			// A replay segment can end well before the chapter file does. Stop the
			// element at its audioEndSeconds and run the same end-of-segment path.
			replayBoundaryPauseGuard = true;
			audioStore.isBuffering = false;
			if (audio.currentTime > replayMeta.audioEndSeconds) {
				audio.currentTime = replayMeta.audioEndSeconds;
			}
			audioStore.syncTime(
				replayMeta.audioEndSeconds,
				audio.duration > 0 ? audio.duration : audioStore.duration
			);
			audio.pause();
			replayBoundaryHandler?.();
			return;
		}
		if (Math.abs(audioStore.currentTime - audio.currentTime) > MIN_UPDATE_THRESHOLD) {
			audioStore.syncTime(
				audio.currentTime,
				audio.duration > 0 ? audio.duration : audioStore.duration
			);
		}
		// Save progress to Dexie every PROGRESS_SAVE_INTERVAL ms
		if (
			audioStore.currentTrack?.id &&
			audioStore.currentTrack?.clipPreview !== true &&
			!audioStore.currentTrack.broadcastLive &&
			!audioStore.isSeeking &&
			audio.currentTime > 0 &&
			now - lastProgressSaveTime >= PROGRESS_SAVE_INTERVAL
		) {
			lastProgressSaveTime = now;
			const chapterId = String(audioStore.currentTrack.id);
			const progressSeconds = replayMeta
				? Math.floor(broadcastReplayProgramTimeFromAudio(replayMeta, audio.currentTime))
				: Math.floor(audio.currentTime);
			const versionId =
				typeof audioStore.currentTrack?.versionId === 'string'
					? audioStore.currentTrack.versionId
					: 'default';
			const track = audioStore.currentTrack;
			const isReplay = typeof track.broadcastId === 'string';
			const progressKey = isReplay
				? broadcastProgressKey(track.broadcastId as string)
				: audioVersionKey(chapterId, versionId);
			db.progress
				.put({
					chapterId: progressKey,
					baseChapterId: chapterId,
					versionId,
					progressSeconds,
					isCompleted: false,
					updatedAt: now,
					...(typeof track.broadcastId === 'string'
						? {
								broadcastId: track.broadcastId,
								broadcastLive: Boolean(track.broadcastLive),
								broadcastTitle:
									typeof track.broadcastTitle === 'string' ? track.broadcastTitle : undefined,
								broadcastBookTitle:
									typeof track.broadcastBookTitle === 'string'
										? track.broadcastBookTitle
										: undefined,
								broadcastVolumeTitle:
									typeof track.broadcastVolumeTitle === 'string'
										? track.broadcastVolumeTitle
										: undefined,
								broadcastCoverUrl:
									typeof track.broadcastCoverUrl === 'string' ? track.broadcastCoverUrl : undefined,
								broadcastHref:
									typeof track.broadcastHref === 'string' ? track.broadcastHref : undefined,
								broadcastDurationSeconds:
									replayMeta?.programDurationSeconds ??
									(typeof track.duration === 'number' ? track.duration : undefined),
								broadcastItemId:
									typeof track.broadcastItemId === 'string' ? track.broadcastItemId : undefined,
								broadcastItemTitle: typeof track.album === 'string' ? track.album : undefined
							}
						: {})
				})
				.catch(() => {});
			if (!isReplay) progressSync.recordProgress(chapterId, progressSeconds, false, versionId);
			void historyService.recordPlayback({
				chapterId,
				versionId,
				positionSeconds: progressSeconds,
				deltaSeconds: Math.round(PROGRESS_SAVE_INTERVAL / 1000),
				isCompleted: false,
				now,
				...(isReplay
					? {
							broadcast: {
								broadcastId: String(track.broadcastId),
								broadcastLive: Boolean(track.broadcastLive),
								broadcastTitle:
									typeof track.broadcastTitle === 'string' ? track.broadcastTitle : undefined,
								broadcastBookTitle:
									typeof track.broadcastBookTitle === 'string'
										? track.broadcastBookTitle
										: undefined,
								broadcastVolumeTitle:
									typeof track.broadcastVolumeTitle === 'string'
										? track.broadcastVolumeTitle
										: undefined,
								broadcastCoverUrl:
									typeof track.broadcastCoverUrl === 'string' ? track.broadcastCoverUrl : undefined,
								broadcastHref:
									typeof track.broadcastHref === 'string' ? track.broadcastHref : undefined,
								broadcastDurationSeconds:
									replayMeta?.programDurationSeconds ??
									(typeof track.duration === 'number' ? track.duration : undefined),
								broadcastItemId:
									typeof track.broadcastItemId === 'string' ? track.broadcastItemId : undefined,
								broadcastItemTitle: typeof track.album === 'string' ? track.album : undefined
							}
						}
					: {})
			});
		}

		// Persist broadcast position for resume on another device (live and replay).
		const broadcastTrack = audioStore.currentTrack;
		if (
			broadcastTrack?.broadcastId &&
			!audioStore.isSeeking &&
			now - lastBroadcastProgressTime >= PROGRESS_SAVE_INTERVAL
		) {
			lastBroadcastProgressTime = now;
			const replayBroadcastMeta = readBroadcastReplayTrackMeta(broadcastTrack);
			const broadcastProgressSeconds = replayBroadcastMeta
				? Math.floor(broadcastReplayProgramTimeFromAudio(replayBroadcastMeta, audio.currentTime))
				: audio.currentTime;
			broadcastProgressSync.record(
				String(broadcastTrack.broadcastId),
				broadcastTrack.broadcastLive ? 'live' : 'replay',
				broadcastProgressSeconds,
				false,
				broadcastTrack.title
			);
		}

		// Track listening duration during active playback
		if (
			audioStore.currentTrack?.id &&
			audioStore.isPlaying &&
			!audioStore.isSeeking &&
			!audio.paused
		) {
			const track = audioStore.currentTrack;
			const chapterDuration = audio.duration > 0 ? audio.duration : audioStore.duration;
			const trackIsBroadcast =
				Boolean(track.broadcastId) ||
				Boolean(track.broadcastLive) ||
				htmlAudio.isLive(chapterDuration);
			listeningTracker.tick(
				String(track.id),
				typeof track.bookId === 'string' ? track.bookId : undefined,
				typeof track.volumeId === 'string' ? track.volumeId : undefined,
				typeof track.versionId === 'string' ? track.versionId : 'default',
				trackIsBroadcast ? undefined : audio.currentTime,
				trackIsBroadcast ? undefined : chapterDuration
			);
			if (now - lastMediaSessionUpdate >= 2000) {
				lastMediaSessionUpdate = now;
				const dur = audio.duration > 0 ? audio.duration : audioStore.duration;
				updateMediaSessionPosition(
					audio.currentTime,
					dur,
					Boolean(track.broadcastLive) || htmlAudio.isLive(dur)
				);
			}
			const remaining =
				Number.isFinite(audio.duration) && audio.duration > 0
					? audio.duration - audio.currentTime
					: Infinity;
			if (
				audioStore.autoAdvance &&
				!track.broadcastLive &&
				(remaining <= 25 ||
					(Number.isFinite(audio.duration) && audio.duration > 0 && audio.duration <= 30))
			) {
				void prepareNextTrackForAutoAdvance();
			}
		}
	}

	$effect(() => {
		if (typeof window === 'undefined') return;
		const onSeekEnd = () => {
			// Persist the committed position right away without waiting for the
			// next 5-second window. While scrubbing saves are skipped.
			lastProgressSaveTime = 0;
			throttledTimeUpdate();
		};
		window.addEventListener('audio:seek-end', onSeekEnd);
		return () => window.removeEventListener('audio:seek-end', onSeekEnd);
	});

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

	async function retryPlayback(audio: HTMLAudioElement): Promise<boolean> {
		if (errorRetryCount >= MAX_ERROR_RETRIES) return false;
		const seq = ++loadSeq;
		errorRetryCount++;
		const delay = 2 ** (errorRetryCount - 1) * ERROR_RETRY_DELAY;
		await new Promise((r) => setTimeout(r, delay));
		if (seq !== loadSeq) return false;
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
				if (seq !== loadSeq) return false;
				if (wasPlaying) await htmlAudio.play();
			}
			return true;
		} catch {
			return false;
		}
	}

	let replayGapTimer: ReturnType<typeof setTimeout> | null = null;
	let replayGapNextTrack: Track | null = null;
	let replayGapLastTick = 0;
	let replayBoundaryPauseGuard = false;
	let replayBoundaryHandler: (() => void) | null = null;

	function continueReplayTrack(
		endedReplayTrack: Track,
		endedReplayMeta: BroadcastReplayTrackMeta,
		nextReplayTrack: Track
	): void {
		const nextMeta = readBroadcastReplayTrackMeta(nextReplayTrack);
		audioStore.playbackRate = normalizeBroadcastPlaybackRate(
			nextMeta?.playbackRate ?? endedReplayMeta.playbackRate
		);
		audioStore.setQueueAndPlay([nextReplayTrack], 0);
		const nextProgramSeconds = nextMeta?.programStartSeconds ?? endedReplayMeta.programEndSeconds;
		broadcastProgressSync.record(
			String(endedReplayTrack.broadcastId),
			'replay',
			Math.floor(nextProgramSeconds),
			false,
			endedReplayTrack.title
		);
		if (typeof window !== 'undefined') {
			window.dispatchEvent(
				new CustomEvent('broadcast:replay-segment-ended', {
					detail: {
						broadcastId: String(endedReplayTrack.broadcastId),
						completed: false,
						programTimeSeconds: nextProgramSeconds
					}
				})
			);
		}
	}

	function scheduleReplayGapTick(): void {
		if (replayGapTimer) clearTimeout(replayGapTimer);
		const tick = () => {
			const gap = audioStore.replayGap;
			const next = replayGapNextTrack;
			if (!gap || !next) {
				replayGapTimer = null;
				return;
			}
			const now = Date.now();
			if (audioStore.isPlaying) {
				const remaining = Math.max(0, gap.remainingSeconds - (now - replayGapLastTick) / 1000);
				audioStore.setReplayGapRemaining(remaining);
				if (remaining <= 0) {
					replayGapTimer = null;
					replayGapNextTrack = null;
					audioStore.clearReplayGap();
					const endedReplayTrack = audioStore.currentTrack;
					const endedReplayMeta = endedReplayTrack
						? readBroadcastReplayTrackMeta(endedReplayTrack)
						: null;
					audioStore.isPlaying = false;
					if (endedReplayTrack && endedReplayMeta) {
						// setQueueAndPlay treats isPlaying=true as "already playing" and only
						// seeks a same-chapter segment without starting the paused audio.
						continueReplayTrack(endedReplayTrack, endedReplayMeta, next);
					}
					return;
				}
			}
			replayGapLastTick = now;
			replayGapTimer = setTimeout(tick, 100);
		};
		replayGapTimer = setTimeout(tick, 100);
	}

	function beginReplayGap(
		endedReplayTrack: Track,
		endedReplayMeta: BroadcastReplayTrackMeta,
		nextReplayTrack: Track,
		gapSeconds: number
	): void {
		if (replayGapTimer) clearTimeout(replayGapTimer);
		replayGapNextTrack = nextReplayTrack;
		replayGapLastTick = Date.now();
		audioStore.beginReplayGap({
			broadcastId: String(endedReplayTrack.broadcastId),
			programStartSeconds: endedReplayMeta.programEndSeconds,
			programEndSeconds: endedReplayMeta.programEndSeconds + gapSeconds,
			remainingSeconds: gapSeconds
		});
		scheduleReplayGapTick();
	}

	/** Controller found a seek target inside a pause and prepared a paused previous-segment track. */
	function onReplayGapStart(event: Event) {
		const detail = (event as CustomEvent<{ broadcastId?: string; nextTrack?: Track }>).detail;
		const track = audioStore.currentTrack;
		const gap = audioStore.replayGap;
		if (!detail?.broadcastId || !track || !gap) return;
		if (String(track.broadcastId ?? '') !== detail.broadcastId) return;
		if (gap.broadcastId !== detail.broadcastId) return;
		const nextReplayTrack = detail.nextTrack;
		if (!nextReplayTrack) return;
		replayGapNextTrack = nextReplayTrack;
		replayGapLastTick = Date.now();
		scheduleReplayGapTick();
	}
	$effect(() => {
		if (!audioStore.replayGap && replayGapTimer) {
			clearTimeout(replayGapTimer);
			replayGapTimer = null;
			replayGapNextTrack = null;
		}
	});

	// ─── Main setup (event listeners on HTMLAudioElement) ──────────────────────
	onMount(() => {
		if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
			const actions: Array<[MediaSessionAction, (details?: MediaSessionActionDetails) => void]> = [
				['play', () => audioStore.play()],
				['pause', () => audioStore.pause()],
				['previoustrack', () => audioStore.previous()],
				['nexttrack', () => audioStore.next()],
				[
					'seekbackward',
					() => {
						if (audioStore.currentTrack?.broadcastLive && !audioStore.currentTrack.broadcastHost) {
							return;
						}
						audioStore.seek(
							audioStore.currentTime - audioStore.seekStep,
							Boolean(audioStore.currentTrack?.broadcastHost)
						);
					}
				],
				[
					'seekforward',
					() => {
						if (audioStore.currentTrack?.broadcastLive && !audioStore.currentTrack.broadcastHost) {
							return;
						}
						audioStore.seek(
							audioStore.currentTime + audioStore.seekStep,
							Boolean(audioStore.currentTrack?.broadcastHost)
						);
					}
				],
				[
					'seekto',
					(details) => {
						if (audioStore.currentTrack?.broadcastLive && !audioStore.currentTrack.broadcastHost) {
							return;
						}
						if (details?.seekTime != null) {
							audioStore.seek(details.seekTime, Boolean(audioStore.currentTrack?.broadcastHost));
						}
					}
				]
			];
			for (const [action, handler] of actions) {
				try {
					navigator.mediaSession.setActionHandler(action, handler);
				} catch {
					/* action unsupported */
				}
			}
		}

		htmlAudio.init();

		preloadAudio = new Audio();
		preloadAudio.muted = true;
		preloadAudio.preload = 'none';

		const audio = htmlAudio.getAudioElement();
		if (!audio) return;

		const ctrl = new AbortController();
		const { signal } = ctrl;

		const handlePageHide = () => {
			// Closing/swiping away the iOS PWA must not leave a phantom Now Playing entry.
			// Do NOT pause on visibilitychange: background listening is intentional.
			pageHidden = true;
			audioStore.pause();
			clearMediaSession();
		};
		const handlePageShow = (event: PageTransitionEvent) => {
			pageHidden = false;
			if (event.persisted) syncMediaSessionMetadata();
		};
		window.addEventListener('pagehide', handlePageHide);
		window.addEventListener('pageshow', handlePageShow);

		// ── Event handlers ────────────────────────────────────────────────────────

		const handlePlay = () => {
			errorRetryCount = 0;
			replayBoundaryPauseGuard = false;
			htmlAudio.setPlaybackRate(audioStore.playbackRate);
			audioStore.isPlaying = true;
			audioStore.isLoading = false;
			audioStore.isBuffering = false;
			forceTimeUpdate();
			requestAnimationFrame(forceTimeUpdate);
			setTimeout(forceTimeUpdate, 50);
		};

		const handlePause = () => {
			if (htmlAudio.getIsSwitching()) return;
			if (replayBoundaryPauseGuard) {
				replayBoundaryPauseGuard = false;
				return;
			}
			forceTimeUpdate();
			audioStore.isPlaying = false;
			audioStore.isBuffering = false;
			progressSync.flushImmediately();
			listeningTracker.flush();
			void broadcastProgressSync.flush();
		};

		const handleError = async (e: Event) => {
			if (htmlAudio.getIsSwitching()) return;
			// A retry may outlive the track it started for: remember what failed so
			// a late failure never paints an error on the next track.
			const errorSeq = loadSeq;
			const errorTrackKey = buildTrackKey(audioStore.currentTrack);
			let message = 'Unknown audio error';
			let recoverable = false;
			if (audio.error) {
				const { code } = audio.error;
				if (code === MediaError.MEDIA_ERR_ABORTED) {
					message = strings.player.audioErrorCancelled;
					recoverable = true;
				} else if (code === MediaError.MEDIA_ERR_NETWORK) {
					message = strings.player.audioErrorNetwork;
					recoverable = true;
				} else if (code === MediaError.MEDIA_ERR_DECODE) {
					message = strings.player.audioErrorDecode;
					recoverable = false;
				} else if (code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
					message = strings.player.audioErrorUnsupported;
					recoverable = true;
				} else {
					message = strings.player.audioErrorUnknown(code);
					recoverable = true;
				}
			} else if (e instanceof ErrorEvent) {
				message = e.message;
				recoverable = true;
			}

			if (recoverable && errorRetryCount < MAX_ERROR_RETRIES) {
				if (await retryPlayback(audio)) return;
				// retryPlayback bumps loadSeq once for its own retry; any other bump
				// or a different current track means the failure is stale.
				if (loadSeq !== errorSeq + 1) return;
				if (buildTrackKey(audioStore.currentTrack) !== errorTrackKey) return;
			}

			audioStore.isPlaying = false;
			audioStore.isLoading = false;
			audioStore.isBuffering = false;
			audioStore.isError = true;
			audioStore.errorMessage =
				recoverable && errorRetryCount >= MAX_ERROR_RETRIES
					? strings.player.audioErrorAfterAttempts(MAX_ERROR_RETRIES, message)
					: message;
		};

		const handleEnded = async () => {
			audioStore.isPlaying = false;
			audioStore.isBuffering = false;
			listeningTracker.flush();
			const endedReplayTrack = audioStore.currentTrack;
			if (endedReplayTrack?.clipPreview === true) {
				// A shared-clip preview never completes the chapter or auto-advances.
				clearPreparedNext(true);
				audioStore.clearClipRange();
				audioStore.seek(endedReplayTrack.clipStart ?? 0, false);
				return;
			}
			const endedReplayMeta = readBroadcastReplayTrackMeta(endedReplayTrack);
			if (endedReplayMeta && endedReplayTrack?.broadcastId) {
				const rawReplayQueue = endedReplayTrack.broadcastReplayQueue;
				const replayQueue: Track[] = Array.isArray(rawReplayQueue)
					? (rawReplayQueue as Track[])
					: [];
				const nextReplayTrack = replayQueue[0];
				if (nextReplayTrack) {
					const remaining = replayQueue.slice(1);
					const nextTrack =
						remaining.length > 0
							? { ...nextReplayTrack, broadcastReplayQueue: remaining }
							: nextReplayTrack;
					const nextMeta = readBroadcastReplayTrackMeta(nextTrack);
					const gapSeconds = nextMeta
						? Math.max(0, nextMeta.programStartSeconds - endedReplayMeta.programEndSeconds)
						: 0;
					if (nextMeta && gapSeconds > 0.001 && !audioStore.skipReplayPauses) {
						beginReplayGap(endedReplayTrack, endedReplayMeta, nextTrack, gapSeconds);
						return;
					}
					continueReplayTrack(endedReplayTrack, endedReplayMeta, nextTrack);
					return;
				}
				const completedProgramTime = Math.max(0, endedReplayMeta.programDurationSeconds);
				const endedVersionId =
					typeof endedReplayTrack.versionId === 'string' ? endedReplayTrack.versionId : 'default';
				db.progress
					.put({
						chapterId: broadcastProgressKey(String(endedReplayTrack.broadcastId)),
						baseChapterId: String(endedReplayTrack.id),
						versionId: endedVersionId,
						progressSeconds: Math.floor(completedProgramTime),
						isCompleted: true,
						updatedAt: Date.now(),
						broadcastId: String(endedReplayTrack.broadcastId),
						broadcastLive: false,
						broadcastHref:
							typeof endedReplayTrack.broadcastHref === 'string'
								? endedReplayTrack.broadcastHref
								: undefined,
						broadcastTitle:
							typeof endedReplayTrack.broadcastTitle === 'string'
								? endedReplayTrack.broadcastTitle
								: undefined
					})
					.catch(() => {});
				broadcastProgressSync.record(
					String(endedReplayTrack.broadcastId),
					'replay',
					Math.floor(completedProgramTime),
					true,
					endedReplayTrack.title
				);
				void broadcastProgressSync.flush();
				if (typeof window !== 'undefined') {
					window.dispatchEvent(
						new CustomEvent('broadcast:replay-segment-ended', {
							detail: {
								broadcastId: String(endedReplayTrack.broadcastId),
								completed: true,
								programTimeSeconds: completedProgramTime
							}
						})
					);
				}
				void historyService
					.recordPlayback({
						chapterId: String(endedReplayTrack.id),
						versionId: endedVersionId,
						positionSeconds: Math.floor(completedProgramTime),
						isCompleted: true,
						broadcast: {
							broadcastId: String(endedReplayTrack.broadcastId),
							broadcastLive: false,
							broadcastTitle:
								typeof endedReplayTrack.broadcastTitle === 'string'
									? endedReplayTrack.broadcastTitle
									: undefined,
							broadcastBookTitle:
								typeof endedReplayTrack.broadcastBookTitle === 'string'
									? endedReplayTrack.broadcastBookTitle
									: undefined,
							broadcastVolumeTitle:
								typeof endedReplayTrack.broadcastVolumeTitle === 'string'
									? endedReplayTrack.broadcastVolumeTitle
									: undefined,
							broadcastCoverUrl:
								typeof endedReplayTrack.broadcastCoverUrl === 'string'
									? endedReplayTrack.broadcastCoverUrl
									: undefined,
							broadcastHref:
								typeof endedReplayTrack.broadcastHref === 'string'
									? endedReplayTrack.broadcastHref
									: undefined,
							broadcastDurationSeconds: Math.floor(completedProgramTime),
							broadcastItemId:
								typeof endedReplayTrack.broadcastItemId === 'string'
									? endedReplayTrack.broadcastItemId
									: undefined,
							broadcastItemTitle:
								typeof endedReplayTrack.album === 'string' ? endedReplayTrack.album : undefined
						}
					})
					.then(() => historyService.flushHistoryQueue());
				return;
			}
			const audioDuration = audio.duration || 0;
			const isLiveStream = htmlAudio.isLive(audioDuration);

			// Mark chapter as completed in local DB, separately from replay progress.
			if (audioStore.currentTrack?.id && !isLiveStream && audioDuration > 0) {
				const track = audioStore.currentTrack;
				const chapterId = String(track.id);
				const isReplay = typeof track.broadcastId === 'string';
				const versionId = typeof track.versionId === 'string' ? track.versionId : 'default';
				const progressKey = isReplay
					? broadcastProgressKey(track.broadcastId as string)
					: audioVersionKey(chapterId, versionId);
				if (!isReplay) {
					audioStore.lastCompletedTrackId = chapterId;
					audioStore.lastCompletedTrackAt = Date.now();
				}
				db.progress
					.put({
						chapterId: progressKey,
						baseChapterId: chapterId,
						versionId,
						progressSeconds: Math.floor(audioDuration),
						isCompleted: true,
						updatedAt: Date.now(),
						...(isReplay
							? {
									broadcastId: String(track.broadcastId),
									broadcastLive: false,
									broadcastHref:
										typeof track.broadcastHref === 'string' ? track.broadcastHref : undefined,
									broadcastTitle:
										typeof track.broadcastTitle === 'string' ? track.broadcastTitle : undefined
								}
							: {})
					})
					.catch(() => {});
				if (!isReplay) {
					progressSync.recordProgress(chapterId, Math.floor(audioDuration), true, versionId);
					progressSync.flushImmediately();
				}
				void historyService
					.recordPlayback({
						chapterId,
						versionId,
						positionSeconds: Math.floor(audioDuration),
						isCompleted: true,
						...(isReplay
							? {
									broadcast: {
										broadcastId: String(track.broadcastId),
										broadcastLive: false,
										broadcastHref:
											typeof track.broadcastHref === 'string' ? track.broadcastHref : undefined,
										broadcastTitle:
											typeof track.broadcastTitle === 'string' ? track.broadcastTitle : undefined
									}
								}
							: {})
					})
					.then(() => historyService.flushHistoryQueue());
			}

			if (audioStore.currentTrack && isLiveStream) {
				audioStore.isError = true;
				audioStore.errorMessage = strings.player.audioErrorLiveLost;
				return;
			}

			if (audioStore.currentTrack?.broadcastId && !audioStore.currentTrack.broadcastLive) {
				broadcastProgressSync.record(
					String(audioStore.currentTrack.broadcastId),
					'replay',
					audioDuration,
					true,
					audioStore.currentTrack.title
				);
				void broadcastProgressSync.flush();
				if (typeof window !== 'undefined') {
					window.dispatchEvent(
						new CustomEvent('broadcast:replay-segment-ended', {
							detail: {
								broadcastId: String(audioStore.currentTrack.broadcastId),
								completed: true,
								programTimeSeconds: audioDuration
							}
						})
					);
				}
			}

			if (audioStore.sleepTimerEndOnTrack) {
				clearPreparedNext(true);
				audioStore.pause();
				audioStore.cancelSleepTimer();
				return;
			}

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
				audioStore.repeatMode === 'one' ||
				(audioStore.autoAdvance && nextIdx === audioStore.currentQueueIndex && nextIdx !== -1)
			) {
				if (audioStore.currentTrack) {
					clearPreparedNext(true);
					restartCurrentTrack();
					return;
				}
			}

			if (!audioStore.autoAdvance || nextIdx === -1) {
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
				preparedNext &&
				preparedNext.forTrackKey === currentKey &&
				preparedNext.queueIndex === nextIdx
					? preparedNext
					: null;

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
				prevTrackKey = buildTrackKey(adopted.track);
				lastProgressSaveTime = 0;
				lastBroadcastProgressTime = 0;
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
		};

		replayBoundaryHandler = () => {
			void handleEnded();
		};

		const handleLoadStart = () => {
			audioStore.isLoading = true;
			audioStore.isBuffering = false;
			audioStore.isError = false;
			audioStore.errorMessage = null;
		};

		const handleCanPlay = () => {
			audioStore.isLoading = false;
			audioStore.isBuffering = false;
			if (audio.duration > 0) audioStore.duration = audio.duration;
			audioStore.isError = false;
			audioStore.errorMessage = null;
		};

		const handleWaiting = () => {
			audioStore.isBuffering = true;
			audioStore.isLoading = false;
		};
		const handlePlaying = () => {
			audioStore.isLoading = false;
			audioStore.isBuffering = false;
			audioStore.isPlaying = true;
		};
		const handleDuration = () => {
			if (audio.duration > 0) audioStore.duration = audio.duration;
		};
		const handleVolume = () => {
			audioStore.volume = audio.volume;
			audioStore.isMuted = audio.muted;
		};
		const handleBufferUpdate = (e: Event) => {
			if (e instanceof CustomEvent && e.detail?.bufferedTime !== undefined) {
				audioStore.bufferedTime = e.detail.bufferedTime;
			}
		};

		const handleManualAudioRetry = () => {
			const track = audioStore.currentTrack;
			if (!track) return;
			errorRetryCount = 0;
			const seq = ++loadSeq;
			const isLive =
				Boolean(track.broadcastLive) ||
				htmlAudio.isLive(audio.duration || audioStore.duration || 0);
			audioStore.setError(null);
			audioStore.isLoading = true;
			audioStore.isBuffering = false;
			void htmlAudio
				.load({
					url: track.url,
					id: track.id,
					versionId: track.versionId,
					startTime: isLive ? 0 : Math.max(0, audio.currentTime || audioStore.currentTime),
					isLiveStream: isLive
				})
				.then(() => {
					if (seq !== loadSeq) return;
					audioStore.isLoading = false;
					audioStore.play();
				})
				.catch(() => {
					if (seq !== loadSeq) return;
					audioStore.setError(strings.player.audioErrorLoad);
				});
		};

		// ── Register ──────────────────────────────────────────────────────────────
		audio.addEventListener('play', handlePlay, { signal });
		audio.addEventListener('pause', handlePause, { signal });
		audio.addEventListener('playing', handlePlaying, { signal });
		audio.addEventListener('waiting', handleWaiting, { signal });
		audio.addEventListener('loadstart', handleLoadStart, { signal });
		audio.addEventListener('canplay', handleCanPlay, { signal });
		audio.addEventListener('canplaythrough', handleCanPlay, { signal });
		audio.addEventListener('timeupdate', throttledTimeUpdate, { signal });
		audio.addEventListener('durationchange', handleDuration, { signal });
		audio.addEventListener('loadedmetadata', handleDuration, { signal });
		audio.addEventListener('volumechange', handleVolume, { signal });
		audio.addEventListener('ended', handleEnded, { signal });
		audio.addEventListener('error', handleError, { signal });
		htmlAudio.addEventListener('bufferUpdate', handleBufferUpdate);
		window.addEventListener('broadcast:replay-gap-start', onReplayGapStart);
		window.addEventListener('hedgehog:audio-retry', handleManualAudioRetry);

		// ── Restore persisted state ───────────────────────────────────────────────
		(async () => {
			if (!audioStore.currentTrack || audioStore.currentTime <= 0) return;
			const seq = ++loadSeq;
			const track = audioStore.currentTrack;
			const restoredReplayMeta = readBroadcastReplayTrackMeta(track);
			if (restoredReplayMeta) audioStore.playbackRate = restoredReplayMeta.playbackRate;
			const audioDur = audio.duration || audioStore.duration || 0;
			const isLive = htmlAudio.isLive(audioDur);
			const startTime = isLive ? 0 : audioStore.currentTime;
			prevTrackKey = buildTrackKey(track); // suppress the track-change effect on restore
			try {
				audioStore.isLoading = true;
				await htmlAudio.load({
					url: track.url,
					id: track.id,
					versionId: track.versionId,
					startTime,
					isLiveStream: isLive
				});
				if (seq !== loadSeq) return;
				htmlAudio.setVolume({ volume: audioStore.volume });
				htmlAudio.setMuted(audioStore.isMuted);
				htmlAudio.setPlaybackRate(audioStore.playbackRate);
				audioStore.isLoading = false;
				audioStore.isPlaying = false;
			} catch {
				if (seq !== loadSeq) return;
				audioStore.isError = true;
				audioStore.errorMessage = strings.player.audioErrorRestore;
				audioStore.isPlaying = false;
				audioStore.isLoading = false;
				audioStore.isBuffering = false;
			}
		})();

		return () => {
			window.removeEventListener('pagehide', handlePageHide);
			window.removeEventListener('pageshow', handlePageShow);
			window.removeEventListener('broadcast:replay-gap-start', onReplayGapStart);
			window.removeEventListener('hedgehog:audio-retry', handleManualAudioRetry);
			loadSeq++;
			replayBoundaryHandler = null;
			ctrl.abort();
			clearMediaSession();
			if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
				for (const action of [
					'play',
					'pause',
					'previoustrack',
					'nexttrack',
					'seekbackward',
					'seekforward',
					'seekto'
				] as MediaSessionAction[]) {
					try {
						navigator.mediaSession.setActionHandler(action, null);
					} catch {
						/* action unsupported */
					}
				}
			}
			if (replayGapTimer) {
				clearTimeout(replayGapTimer);
				replayGapTimer = null;
			}
			clearPreparedNext(true);
			htmlAudio.removeEventListener('bufferUpdate', handleBufferUpdate);
			listeningTracker.flush();
			void historyService.flushHistoryQueue();
			if (preloadAudio) {
				preloadAudio.src = '';
				preloadAudio = null;
			}
		};
	});

	// ─── Reactive sync effects ──────────────────────────────────────────────────

	/** Sync playback rate to audio element */
	$effect(() => {
		htmlAudio.setPlaybackRate(audioStore.playbackRate);
	});

	/** Load new track and play when currentTrack changes */
	$effect(() => {
		const track = audioStore.currentTrack;
		const trackKey = buildTrackKey(track);
		if (!track || trackKey === prevTrackKey) return;
		clearPreparedNext(true);
		listeningTracker.flush();
		void historyService.flushHistoryQueue();
		void broadcastProgressSync.flush();
		prevTrackKey = trackKey;

		const audio = htmlAudio.getAudioElement();
		if (!audio) return;

		// Reset progress save timers for new track
		lastProgressSaveTime = 0;
		lastBroadcastProgressTime = 0;

		const startTime = track.startTime ?? 0;
		const seq = ++loadSeq;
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
				if (seq !== loadSeq) return;
				audioStore.isLoading = false;
				if (audioStore.isPlaying) {
					return htmlAudio.play().catch((err) => {
						if (seq !== loadSeq) return;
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
				if (seq !== loadSeq) return;
				audioStore.isLoading = false;
				audioStore.setError(strings.player.audioErrorLoad);
			});
	});

	// Play/pause and seek are handled directly by audioStore.play()/.pause()/.seek()
	// and htmlAudio.load({ startTime }) on track switches; an $effect on
	// audioStore.currentTime would fire while htmlAudio.load() is awaiting local
	// source lookup and seek the outgoing audio file before its src is replaced.

	/** Sync volume changes */
	$effect(() => {
		htmlAudio.setVolume({ volume: audioStore.volume });
	});

	/** Sync mute changes */
	$effect(() => {
		htmlAudio.setMuted(audioStore.isMuted);
	});

	/** Reset preload audio when queue changes drastically */
	$effect(() => {
		const qLen = audioStore.queue.length; // track reactively
		if (qLen === 0 && preloadAudio) preloadAudio.src = '';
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
</script>

{@render children()}
