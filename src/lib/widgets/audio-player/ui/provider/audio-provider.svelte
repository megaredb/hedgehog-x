<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import type { Snippet } from 'svelte';
	import { htmlAudio } from '$lib/entities/audio';
	import type { Track } from '$lib/entities/audio';
	import { audioStore, calculateNextIndex } from '$lib/features/audio-player';
	import { db } from '$lib/features/offline-db';
	import { progressSync } from '$lib/features/services';
	import { historyService } from '$lib/features/services';
	import { listeningTracker } from '$lib/features/services';
	import { broadcastProgressSync } from '$lib/features/services';
	import { forceOffline } from '$lib/features/client';
	import {
		broadcastReplayProgramTimeFromAudio,
		readBroadcastReplayTrackMeta,
		type BroadcastReplayTrackMeta
	} from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';
	import {
		MAX_ERROR_RETRIES,
		MEDIA_SESSION_ACTIONS,
		PROGRESS_SAVE_INTERVAL,
		REPLAY_GAP_TICK_MS,
		buildCompletedHistory,
		buildCompletedProgress,
		buildHistoryOnTimeUpdate,
		buildProgressOnTimeUpdate,
		buildReplayCompletedHistory,
		buildTrackKey,
		clearMediaSession,
		createMediaSessionActionHandlers,
		createReplayGapState,
		describeAudioError,
		dispatchReplaySegmentEnded,
		formatAudioErrorMessage,
		matchesPreparedNext,
		mediaSessionMetadata,
		mediaSessionPlaybackState,
		nextReplayPlaybackRate,
		nextReplayProgramSeconds,
		nextReplayQueueTrack,
		replayCompletedProgramSeconds,
		replayGapRemaining,
		replayGapSeconds,
		retryDelayMs,
		shouldAutoAdvance,
		shouldPrepareNextForAutoAdvance,
		shouldRestartForRepeat,
		shouldRetryAudioError,
		shouldWaitReplayGap,
		updateMediaSessionPosition,
		type PreparedNextTrack
	} from './parts';

	interface Props {
		tracks?: Track[];
		children: Snippet;
	}

	let { tracks = [], children }: Props = $props();

	// ─── Constants ─────────────────────────────────────────────────────────────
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
	let wakeLock: WakeLockSentinel | null = null;
	let lastMediaSessionUpdate = 0;

	let preparedNext: PreparedNextTrack | null = null;
	let preparingForKey: string | null = null;

	function clearPreparedNext(revokeBlob = true) {
		if (preparedNext?.createdBlobUrl && revokeBlob) {
			URL.revokeObjectURL(preparedNext.createdBlobUrl);
		}
		preparedNext = null;
		preparingForKey = null;
	}

	let pageHidden = false;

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
		const progressTrack = audioStore.currentTrack;
		if (
			progressTrack?.id &&
			progressTrack.clipPreview !== true &&
			!progressTrack.broadcastLive &&
			!audioStore.isSeeking &&
			audio.currentTime > 0 &&
			now - lastProgressSaveTime >= PROGRESS_SAVE_INTERVAL
		) {
			lastProgressSaveTime = now;
			const chapterId = String(progressTrack.id);
			const progressSeconds = replayMeta
				? Math.floor(broadcastReplayProgramTimeFromAudio(replayMeta, audio.currentTime))
				: Math.floor(audio.currentTime);
			const versionId =
				typeof progressTrack.versionId === 'string' ? progressTrack.versionId : 'default';
			db.progress
				.put(
					buildProgressOnTimeUpdate({
						track: progressTrack,
						chapterId,
						versionId,
						progressSeconds,
						now,
						replayMeta
					})
				)
				.catch(() => {});
			if (typeof progressTrack.broadcastId !== 'string') {
				progressSync.recordProgress(chapterId, progressSeconds, false, versionId);
			}
			void historyService.recordPlayback(
				buildHistoryOnTimeUpdate({
					track: progressTrack,
					chapterId,
					versionId,
					progressSeconds,
					now,
					replayMeta
				})
			);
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
					Boolean(track.broadcastLive) || htmlAudio.isLive(dur),
					audioStore.playbackRate
				);
			}
			if (
				shouldPrepareNextForAutoAdvance({
					autoAdvance: audioStore.autoAdvance,
					broadcastLive: Boolean(track.broadcastLive),
					currentTime: audio.currentTime,
					duration: audio.duration
				})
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
		const delay = retryDelayMs(errorRetryCount);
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
		audioStore.playbackRate = nextReplayPlaybackRate(nextMeta, endedReplayMeta);
		audioStore.setQueueAndPlay([nextReplayTrack], 0);
		const nextProgramSeconds = nextReplayProgramSeconds(nextMeta, endedReplayMeta);
		broadcastProgressSync.record(
			String(endedReplayTrack.broadcastId),
			'replay',
			Math.floor(nextProgramSeconds),
			false,
			endedReplayTrack.title
		);
		dispatchReplaySegmentEnded(String(endedReplayTrack.broadcastId), false, nextProgramSeconds);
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
				const remaining = replayGapRemaining(gap.remainingSeconds, replayGapLastTick, now);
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
			replayGapTimer = setTimeout(tick, REPLAY_GAP_TICK_MS);
		};
		replayGapTimer = setTimeout(tick, REPLAY_GAP_TICK_MS);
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
		audioStore.beginReplayGap(createReplayGapState(endedReplayTrack, endedReplayMeta, gapSeconds));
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
			for (const [action, handler] of createMediaSessionActionHandlers(audioStore)) {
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
			const errorInfo = audio.error
				? describeAudioError(audio.error.code)
				: e instanceof ErrorEvent
					? describeAudioError(null, e.message)
					: describeAudioError(null);
			const { message, recoverable } = errorInfo;

			if (shouldRetryAudioError(recoverable, errorRetryCount)) {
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
			audioStore.errorMessage = formatAudioErrorMessage(recoverable, errorRetryCount, message);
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
				const nextTrack = nextReplayQueueTrack(endedReplayTrack.broadcastReplayQueue);
				if (nextTrack) {
					const nextMeta = readBroadcastReplayTrackMeta(nextTrack);
					const gapSeconds = replayGapSeconds(endedReplayMeta, nextMeta);
					if (nextMeta && shouldWaitReplayGap(gapSeconds, audioStore.skipReplayPauses)) {
						beginReplayGap(endedReplayTrack, endedReplayMeta, nextTrack, gapSeconds);
						return;
					}
					continueReplayTrack(endedReplayTrack, endedReplayMeta, nextTrack);
					return;
				}
				const completedProgramTime = replayCompletedProgramSeconds(endedReplayMeta);
				const endedVersionId =
					typeof endedReplayTrack.versionId === 'string' ? endedReplayTrack.versionId : 'default';
				db.progress
					.put(
						buildCompletedProgress({
							track: endedReplayTrack,
							chapterId: String(endedReplayTrack.id),
							versionId: endedVersionId,
							progressSeconds: Math.floor(completedProgramTime),
							now: Date.now()
						})
					)
					.catch(() => {});
				broadcastProgressSync.record(
					String(endedReplayTrack.broadcastId),
					'replay',
					Math.floor(completedProgramTime),
					true,
					endedReplayTrack.title
				);
				void broadcastProgressSync.flush();
				dispatchReplaySegmentEnded(
					String(endedReplayTrack.broadcastId),
					true,
					completedProgramTime
				);
				void historyService
					.recordPlayback(
						buildReplayCompletedHistory({
							track: endedReplayTrack,
							versionId: endedVersionId,
							completedProgramTime,
							replayMeta: endedReplayMeta
						})
					)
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
				if (!isReplay) {
					audioStore.lastCompletedTrackId = chapterId;
					audioStore.lastCompletedTrackAt = Date.now();
				}
				db.progress
					.put(
						buildCompletedProgress({
							track,
							chapterId,
							versionId,
							progressSeconds: Math.floor(audioDuration),
							now: Date.now()
						})
					)
					.catch(() => {});
				if (!isReplay) {
					progressSync.recordProgress(chapterId, Math.floor(audioDuration), true, versionId);
					progressSync.flushImmediately();
				}
				void historyService
					.recordPlayback(
						buildCompletedHistory({
							track,
							chapterId,
							versionId,
							durationSeconds: audioDuration
						})
					)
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
				dispatchReplaySegmentEnded(
					String(audioStore.currentTrack.broadcastId),
					true,
					audioDuration
				);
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
				preparedNext && matchesPreparedNext(preparedNext, currentKey, nextIdx)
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
				for (const action of MEDIA_SESSION_ACTIONS) {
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
