import { untrack } from 'svelte';
import { htmlAudio, type Track } from '$lib/entities/audio';
import { resolveMediaUrl } from '$lib/shared/lib/utils';
import { calculateNextIndex, calculatePreviousIndex, type RepeatMode } from '$lib/entities/audio';
import { db } from '$lib/features/offline-db';
import { audioVersionKey, broadcastProgressKey, normalizeVersionId } from '$lib/entities/audio';
import { resolveLiveBroadcastResumeOffset } from '$lib/entities/broadcast';
import type { LastPlayerState } from '$lib/shared/settings';
import { strings } from '$lib/shared/constants';
import { publishPreferencesPatch } from '$lib/shared/lib/preferencesBridge';
import { requestBookDetailsSync } from '$lib/shared/lib/bookDetailsBridge';

export type { RepeatMode } from '$lib/entities/audio';
export { calculateNextIndex, calculatePreviousIndex } from '$lib/entities/audio';

export interface BroadcastReplayGapState {
	broadcastId: string;
	programStartSeconds: number;
	programEndSeconds: number;
	remainingSeconds: number;
}
import {
	parseSeekStep,
	parsePlaybackRate,
	parseAutoAdvance,
	isValidPlaybackRate
} from '$lib/shared/settings';

import {
	SEEK_STEP_STORAGE_KEY,
	AUTO_ADVANCE_STORAGE_KEY,
	PLAYBACK_RATE_STORAGE_KEY,
	WAKE_LOCK_STORAGE_KEY
} from '$lib/shared/constants';
export {
	SEEK_STEP_STORAGE_KEY,
	AUTO_ADVANCE_STORAGE_KEY,
	PLAYBACK_RATE_STORAGE_KEY,
	WAKE_LOCK_STORAGE_KEY
};

// ─── Helper functions ────────────────────────────────────────────────────────

export function canUseDOM(): boolean {
	return typeof window !== 'undefined' && !!window.document?.createElement;
}

// ─── Store ───────────────────────────────────────────────────────────────────

const STORAGE_KEY = 'audio:ui:store';
const SKIP_REPLAY_PAUSES_STORAGE_KEY = 'hedgehog:broadcast:skip-replay-pauses';

class AudioStore {
	// ── Reactive state ──────────────────────────────────────────────────────
	currentTrack: Track | null = $state.raw(null);
	queue: Track[] = $state.raw([]);
	isPlaying = $state(false);
	isLoading = $state(false);
	isBuffering = $state(false);
	volume = $state(1);
	isMuted = $state(false);
	playbackRate = $state(1);
	repeatMode: RepeatMode = $state('none');
	shuffleEnabled = $state(false);
	currentTime = $state(0);
	duration = $state(0);
	progress = $state(0);
	bufferedTime = $state(0);
	isError = $state(false);
	errorMessage: string | null = $state(null);
	noticeMessage: string | null = $state(null);
	currentQueueIndex = $state(-1);
	sleepTimerEndsAt: number | null = $state(null);
	sleepTimerEndOnTrack = $state(false);
	sleepTimerRemainingSec = $state(0);
	/** Bookmark fragment bounds; playback pauses when clipEnd is reached. */
	clipStart: number | null = $state(null);
	clipEnd: number | null = $state(null);
	/** Active replay pause gap while waiting in wall-clock time instead of skipping it. */
	replayGap: BroadcastReplayGapState | null = $state.raw(null);
	skipReplayPauses = $state(false);

	// ── User preferences ────────────────────────────────────────────────────
	seekStep = $state(10);
	autoAdvance = $state(true);
	wakeLockEnabled = $state(false);

	// ── Track completion event ──────────────────────────────────────────────
	lastCompletedTrackId: string | null = $state(null);
	lastCompletedTrackAt = $state(0);

	// ── Undo seek state ──────────────────────────────────────────────────────
	lastSeekFrom: number | null = $state(null);
	undoSeekAvailable = $state(false);
	/** Whether lastSeekFrom is audio-local seconds or broadcast program seconds. */
	undoSeekKind = $state<'audio' | 'program'>('audio');
	/** True while the user drags the progress bar; progress must not be persisted yet. */
	isSeeking = $state(false);
	private seekAnchor: number | null = null;
	private playRequestSeq = 0;
	private undoTimer: ReturnType<typeof setTimeout> | null = null;
	private noticeTimer: ReturnType<typeof setTimeout> | null = null;
	private lastSyncedPlayerKey = '';
	private lastSyncedPlayerAt = 0;

	constructor() {
		if (canUseDOM()) this.loadFromStorage();
	}

	// ── Persistence ─────────────────────────────────────────────────────────

	loadFromStorage(): void {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (raw) {
				const d = JSON.parse(raw);
				if (d && typeof d === 'object') {
					const isTrack = (value: unknown): value is Track =>
						!!value && typeof value === 'object' && typeof (value as Track).url === 'string';
					if (isTrack(d.currentTrack) && d.currentTrack.clipPreview !== true) {
						this.currentTrack = {
							...d.currentTrack,
							broadcastHost: false
						};
					}
					if (Array.isArray(d.queue)) {
						this.queue = d.queue
							.filter(isTrack)
							.filter((t: Track) => t.clipPreview !== true)
							.map((t: Track) => ({
								...t,
								broadcastHost: false
							}));
					}
					if (d.volume !== undefined) this.volume = d.volume;
					if (d.isMuted !== undefined) this.isMuted = d.isMuted;
					if (isValidPlaybackRate(d.playbackRate)) this.playbackRate = d.playbackRate;
					if (d.currentTime !== undefined) this.currentTime = d.currentTime;
					if (d.currentQueueIndex !== undefined) this.currentQueueIndex = d.currentQueueIndex;

					// Restore the known duration too, otherwise the player shows 0:00 until
					// the audio element loads its metadata on a fresh page load.
					const restoredTrack = this.currentTrack ?? this.queue[this.currentQueueIndex] ?? null;
					const restoredDuration = Number(restoredTrack?.duration);
					if (Number.isFinite(restoredDuration) && restoredDuration > 0) {
						this.duration = restoredDuration;
						this.progress = Math.min(100, (this.currentTime / restoredDuration) * 100);
					}
				}
			}
		} catch {
			/* ignore */
		}

		try {
			const step = parseSeekStep(localStorage.getItem(SEEK_STEP_STORAGE_KEY));
			if (step !== null) this.seekStep = step;
			const auto = parseAutoAdvance(localStorage.getItem(AUTO_ADVANCE_STORAGE_KEY));
			if (auto !== null) this.autoAdvance = auto;
			const wake = parseAutoAdvance(localStorage.getItem(WAKE_LOCK_STORAGE_KEY));
			if (wake !== null) this.wakeLockEnabled = wake;
			const rate = parsePlaybackRate(localStorage.getItem(PLAYBACK_RATE_STORAGE_KEY));
			if (rate !== null) this.playbackRate = rate;
			const skipReplayPauses = localStorage.getItem(SKIP_REPLAY_PAUSES_STORAGE_KEY);
			if (skipReplayPauses === '1' || skipReplayPauses === '0') {
				this.skipReplayPauses = skipReplayPauses === '1';
			}
		} catch {
			/* ignore */
		}
	}

	reapplyMirrorUrls(): void {
		untrack(() => {
			if (this.currentTrack) {
				const nextUrl = resolveMediaUrl(this.currentTrack.url);
				if (nextUrl !== this.currentTrack.url) {
					this.currentTrack = { ...this.currentTrack, url: nextUrl };
				}
			}
			if (this.queue.length > 0) {
				let changed = false;
				const nextQueue = this.queue.map((t) => {
					const nextUrl = resolveMediaUrl(t.url);
					if (nextUrl !== t.url) {
						changed = true;
						return { ...t, url: nextUrl };
					}
					return t;
				});
				if (changed) {
					this.queue = nextQueue;
				}
			}
		});
	}

	private maybeSyncPlayerState(force = false): void {
		if (!canUseDOM()) return;
		const track = this.currentTrack;
		if (!track || track.broadcastId || !track.id) return;
		// A shared-clip preview is not "continue listening" state for the account.
		if (track.clipPreview === true) return;
		const chapterId = String(track.id);
		const versionId = normalizeVersionId(track.versionId);
		const key = `${chapterId}::${versionId}`;
		const now = Date.now();
		if (!force && key === this.lastSyncedPlayerKey && now - this.lastSyncedPlayerAt < 30_000) {
			return;
		}
		this.lastSyncedPlayerKey = key;
		this.lastSyncedPlayerAt = now;
		const lastPlayerState: LastPlayerState = {
			chapterId,
			versionId,
			currentTime: Math.max(0, Math.floor(this.currentTime)),
			...(this.duration > 0 ? { duration: Math.floor(this.duration) } : {}),
			...(track.title ? { trackTitle: track.title.slice(0, 255) } : {}),
			...(track.bookId ? { bookId: track.bookId } : {}),
			...(track.volumeId ? { volumeId: track.volumeId } : {}),
			updatedAt: now
		};
		publishPreferencesPatch({ lastPlayerState }, { tier: force ? 'fast' : 'playback' });
	}

	saveToStorage(syncRemote = false): void {
		if (!canUseDOM()) return;
		// Never persist a clip preview over the real listening state.
		if (this.currentTrack?.clipPreview === true) return;
		try {
			localStorage.setItem(
				STORAGE_KEY,
				JSON.stringify({
					currentTrack: this.currentTrack,
					queue: this.queue,
					volume: this.volume,
					isMuted: this.isMuted,
					playbackRate: this.playbackRate,
					currentTime: this.currentTime,
					currentQueueIndex: this.currentQueueIndex
				})
			);
		} catch {
			/* ignore */
		}
		this.maybeSyncPlayerState(syncRemote);
	}

	async restoreLastPlayerState(state: LastPlayerState): Promise<void> {
		if (!canUseDOM() || this.currentTrack) return;
		const versionId = normalizeVersionId(state.versionId);
		let chapter = await db.chapters.get(state.chapterId);
		if (!chapter && state.bookId) {
			await requestBookDetailsSync(state.bookId);
			chapter = await db.chapters.get(state.chapterId);
		}
		if (this.currentTrack || !chapter) return;

		const volumeId = state.volumeId ?? chapter.volumeId;
		const [volume, versionRow] = await Promise.all([
			db.volumes.get(volumeId),
			versionId !== 'default'
				? db.chapterAudioVersions.where({ chapterId: chapter.id, versionId }).first()
				: Promise.resolve(undefined)
		]);
		if (this.currentTrack) return;

		const book = volume ? await db.books.get(volume.bookId) : undefined;
		const volumeChapters = await db.chapters
			.where('volumeId')
			.equals(volumeId)
			.sortBy('chapterNumber');
		const album = volume?.title || (volume?.volumeNumber ? `Том ${volume.volumeNumber}` : '');
		const artwork = volume?.coverUrl || book?.coverUrl || undefined;
		const blurhash = volume?.blurhash || book?.blurhash || undefined;
		const artist = book?.title || strings.common.appName;

		let queue: Track[];
		if (versionId !== 'default') {
			const versionTracks = await db.chapterAudioVersions
				.where('chapterId')
				.anyOf(volumeChapters.map((c) => c.id))
				.toArray();
			const byChapter = new Map(
				versionTracks.filter((v) => v.versionId === versionId).map((v) => [v.chapterId, v])
			);
			queue = volumeChapters
				.filter((c) => byChapter.has(c.id))
				.map((c) => {
					const v = byChapter.get(c.id)!;
					return {
						id: c.id,
						title: v.title || c.title,
						url: resolveMediaUrl(v.audioUrl),
						duration: v.durationSeconds,
						versionId,
						album,
						artist,
						artwork,
						blurhash,
						volumeId,
						bookId: book?.id ?? state.bookId
					};
				});
		} else {
			queue = volumeChapters.map((c) => ({
				id: c.id,
				title: c.title,
				url: resolveMediaUrl(c.audioUrl),
				duration: c.durationSeconds,
				versionId: 'default',
				album,
				artist,
				artwork,
				blurhash,
				volumeId,
				bookId: book?.id ?? state.bookId
			}));
		}

		const idx = queue.findIndex((t) => String(t.id) === chapter!.id);
		const targetTrack: Track =
			idx >= 0
				? { ...queue[idx], startTime: state.currentTime }
				: {
						id: chapter.id,
						title: versionRow?.title || state.trackTitle || chapter.title,
						url: resolveMediaUrl(versionRow?.audioUrl || chapter.audioUrl),
						duration: versionRow?.durationSeconds ?? state.duration ?? chapter.durationSeconds,
						versionId,
						album,
						artist,
						artwork,
						blurhash,
						volumeId,
						bookId: book?.id ?? state.bookId,
						startTime: state.currentTime
					};

		this.queue = queue.length > 0 ? queue : [targetTrack];
		this.currentQueueIndex = idx >= 0 ? idx : 0;
		this.currentTrack = targetTrack;
		this.duration = Number(targetTrack.duration) || state.duration || 0;
		this.currentTime =
			this.duration > 0 ? Math.min(state.currentTime, this.duration) : state.currentTime;
		this.progress = this.duration > 0 ? (this.currentTime / this.duration) * 100 : 0;
		this.isPlaying = false;
		this.isLoading = false;
		this.lastSyncedPlayerKey = `${chapter.id}::${versionId}`;
		this.lastSyncedPlayerAt = Date.now();
		this.saveToStorage(false);
	}

	/** Drop the previous user's player state on logout/account switch. */
	clearAllLocalState(): void {
		this.isPlaying = false;
		this.isLoading = false;
		this.isBuffering = false;
		htmlAudio.cleanup();
		this.currentTrack = null;
		this.queue = [];
		this.currentQueueIndex = -1;
		this.currentTime = 0;
		this.duration = 0;
		this.progress = 0;
		this.bufferedTime = 0;
		this.isError = false;
		this.errorMessage = null;
		this.setNotice(null);
		this.clipStart = null;
		this.clipEnd = null;
		this.sleepTimerEndsAt = null;
		this.sleepTimerEndOnTrack = false;
		this.sleepTimerRemainingSec = 0;
		// Drop transient player UI/timers and fence off any pending async switch
		// so a previous user's track cannot load after logout.
		this.playRequestSeq += 1;
		this.replayGap = null;
		this.lastSeekFrom = null;
		this.undoSeekAvailable = false;
		this.undoSeekKind = 'audio';
		this.isSeeking = false;
		this.seekAnchor = null;
		this.lastCompletedTrackId = null;
		this.lastCompletedTrackAt = 0;
		this.lastSyncedPlayerKey = '';
		this.lastSyncedPlayerAt = 0;
		if (this.undoTimer) {
			clearTimeout(this.undoTimer);
			this.undoTimer = null;
		}
		if (canUseDOM()) {
			try {
				localStorage.removeItem(STORAGE_KEY);
			} catch {
				// Storage can be unavailable.
			}
		}
	}

	// ── Playback actions ────────────────────────────────────────────────────

	setSkipReplayPauses(enabled: boolean): void {
		this.skipReplayPauses = Boolean(enabled);
		try {
			localStorage.setItem(SKIP_REPLAY_PAUSES_STORAGE_KEY, enabled ? '1' : '0');
		} catch {
			/* storage can be unavailable */
		}
		if (enabled) this.skipReplayGap();
	}

	beginReplayGap(gap: BroadcastReplayGapState): void {
		this.replayGap = { ...gap };
		this.isPlaying = true;
		this.isLoading = false;
		this.isBuffering = false;
	}

	setReplayGapRemaining(remainingSeconds: number): void {
		if (!this.replayGap) return;
		this.replayGap = {
			...this.replayGap,
			remainingSeconds: Math.max(0, Number.isFinite(remainingSeconds) ? remainingSeconds : 0)
		};
	}

	skipReplayGap(): void {
		if (!this.replayGap) return;
		this.isPlaying = true;
		this.replayGap = { ...this.replayGap, remainingSeconds: 0 };
	}

	clearReplayGap(): void {
		if (this.replayGap) this.replayGap = null;
	}

	play(): void {
		if (this.isLoading) return;
		if (this.replayGap) {
			this.isPlaying = true;
			return;
		}
		const liveResumeOffset = resolveLiveBroadcastResumeOffset(this.currentTrack);
		if (liveResumeOffset !== null) {
			this.seek(liveResumeOffset, false);
		}
		this.isPlaying = true;
		void htmlAudio.play().catch((error) => {
			this.isPlaying = false;
			if (error instanceof DOMException && error.name === 'NotAllowedError') {
				this.setNotice('Нажмите «Воспроизвести», чтобы продолжить');
				return;
			}
			this.setError(error instanceof Error ? error.message : strings.player.audioErrorPlayback);
		});
	}

	pause(): void {
		this.isPlaying = false;
		htmlAudio.pause();
		this.saveToStorage(true);
	}

	togglePlay(): void {
		if (this.isLoading) return;
		if (this.isPlaying) {
			this.pause();
		} else {
			this.play();
		}
	}

	setClipRange(start: number, end?: number | null): void {
		this.clipStart = end != null && end > start ? start : null;
		this.clipEnd = end != null && end > start ? end : null;
	}

	clearClipRange(): void {
		this.clipStart = null;
		this.clipEnd = null;
	}

	/** Starts a scrub gesture: remembers the position the user started from. */
	beginSeek(): void {
		if (this.isSeeking) return;
		this.isSeeking = true;
		this.seekAnchor = this.currentTime;
	}

	/**
	 * Ends a scrub gesture. Only now the undo entry is created, so dragging the
	 * bar does not overwrite lastSeekFrom on every pointer move.
	 */
	endSeek(): void {
		if (!this.isSeeking) return;
		this.isSeeking = false;
		const anchor = this.seekAnchor;
		this.seekAnchor = null;
		if (anchor !== null && Math.abs(this.currentTime - anchor) > 10) {
			this.lastSeekFrom = anchor;
			this.undoSeekKind = 'audio';
			this.undoSeekAvailable = true;
			if (this.undoTimer) clearTimeout(this.undoTimer);
			this.undoTimer = setTimeout(() => {
				this.undoSeekAvailable = false;
			}, 6000);
		}
		if (typeof window !== 'undefined') {
			window.dispatchEvent(
				new CustomEvent('audio:user-seek', { detail: { time: this.currentTime } })
			);
			window.dispatchEvent(
				new CustomEvent('audio:seek-end', { detail: { time: this.currentTime } })
			);
		}
	}

	seek(time: number, isInteractive = true): void {
		const wasReplayGap = Boolean(this.replayGap);
		if (wasReplayGap) this.clearReplayGap();
		const valid =
			this.duration > 0 ? Math.max(0, Math.min(time, this.duration)) : Math.max(0, time);
		// While scrubbing the anchor is captured once in beginSeek/endSeek; do not
		// move it on every pointer move.
		if (isInteractive && !this.isSeeking && Math.abs(valid - this.currentTime) > 10) {
			this.lastSeekFrom = this.currentTime;
			this.undoSeekKind = 'audio';
			this.undoSeekAvailable = true;
			if (this.undoTimer) clearTimeout(this.undoTimer);
			this.undoTimer = setTimeout(() => {
				this.undoSeekAvailable = false;
			}, 6000);
		}
		this.currentTime = valid;
		this.progress = this.duration > 0 ? (valid / this.duration) * 100 : 0;
		// Directly seek the audio element so fast drags and explicit seeks apply
		// immediately without an effect touching an outgoing track during switches.
		htmlAudio.setCurrentTime(valid);
		if (isInteractive && !this.isSeeking && typeof window !== 'undefined') {
			window.dispatchEvent(new CustomEvent('audio:user-seek', { detail: { time: valid } }));
		}
		if (wasReplayGap && this.isPlaying) this.play();
	}

	undoSeek(): void {
		if (this.lastSeekFrom !== null) {
			const target = this.lastSeekFrom;
			const wasProgramSeek = this.undoSeekKind === 'program';
			this.undoSeekAvailable = false;
			this.lastSeekFrom = null;
			this.undoSeekKind = 'audio';
			if (this.undoTimer) {
				clearTimeout(this.undoTimer);
				this.undoTimer = null;
			}
			if (wasProgramSeek) {
				if (typeof window !== 'undefined') {
					window.dispatchEvent(
						new CustomEvent('audio:undo-program-seek', { detail: { programSeconds: target } })
					);
				}
				return;
			}
			this.seek(target, false);
			if (typeof window !== 'undefined') {
				window.dispatchEvent(new CustomEvent('audio:user-seek', { detail: { time: target } }));
				window.dispatchEvent(new CustomEvent('audio:seek-end', { detail: { time: target } }));
			}
		}
	}

	/** Registers a user-initiated broadcast program seek (replay or community-host live). */
	rememberProgramSeek(fromProgramSeconds: number): void {
		if (!Number.isFinite(fromProgramSeconds)) return;
		this.lastSeekFrom = Math.max(0, fromProgramSeconds);
		this.undoSeekKind = 'program';
		this.undoSeekAvailable = true;
		if (this.undoTimer) clearTimeout(this.undoTimer);
		this.undoTimer = setTimeout(() => {
			this.undoSeekAvailable = false;
		}, 6000);
	}

	dismissUndoSeek(): void {
		this.undoSeekAvailable = false;
		this.undoSeekKind = 'audio';
	}

	async withSavedStart(track: Track, reason: 'explicit' | 'auto' = 'explicit'): Promise<Track> {
		const hasExplicitStart =
			reason === 'explicit' &&
			typeof track.startTime === 'number' &&
			Number.isFinite(track.startTime) &&
			track.startTime >= 0;
		if (track.broadcastId) {
			if (track.broadcastLive) return track;
			if (hasExplicitStart) return track;
			const replay = await db.progress.get(broadcastProgressKey(String(track.broadcastId)));
			if (!replay || replay.isCompleted || replay.progressSeconds <= 0) {
				return reason === 'auto' ? { ...track, startTime: 0 } : track;
			}
			return { ...track, startTime: replay.progressSeconds };
		}
		if (hasExplicitStart) return track;
		const versionId = normalizeVersionId(track.versionId);
		const saved = await db.progress.get(audioVersionKey(String(track.id), versionId));
		if (!saved || saved.isCompleted || saved.progressSeconds <= 0) {
			return reason === 'auto' ? { ...track, startTime: 0 } : track;
		}
		return { ...track, startTime: saved.progressSeconds };
	}

	async resolveNextTrackForAutoAdvance(): Promise<{ index: number; track: Track } | null> {
		const idx = calculateNextIndex({
			queue: this.queue,
			currentQueueIndex: this.currentQueueIndex,
			shuffleEnabled: this.shuffleEnabled,
			repeatMode: this.repeatMode
		});
		const track = this.queue[idx];
		if (idx === -1 || !track) return null;
		const resolved = await this.withSavedStart(track, 'auto');
		return { index: idx, track: resolved };
	}

	next(): void {
		const reqSeq = ++this.playRequestSeq;
		const idx = calculateNextIndex({
			queue: this.queue,
			currentQueueIndex: this.currentQueueIndex,
			shuffleEnabled: this.shuffleEnabled,
			repeatMode: this.repeatMode
		});
		const track = this.queue[idx];
		if (idx === -1 || !track) {
			this.isLoading = false;
			this.isPlaying = false;
			this.isBuffering = false;
			return;
		}
		void this.withSavedStart(track).then((resolved) => {
			if (reqSeq !== this.playRequestSeq) return;
			this.loadAndPlayTrack(resolved, idx);
		});
	}

	previous(): void {
		const reqSeq = ++this.playRequestSeq;
		const idx = calculatePreviousIndex({
			queue: this.queue,
			currentQueueIndex: this.currentQueueIndex,
			shuffleEnabled: this.shuffleEnabled,
			repeatMode: this.repeatMode
		});
		const track = this.queue[idx];
		if (idx === -1 || !track) {
			if (this.currentQueueIndex === 0) {
				this.seek(0, false);
				return;
			}
			this.isLoading = false;
			this.isPlaying = false;
			this.isBuffering = false;
			return;
		}
		void this.withSavedStart(track).then((resolved) => {
			if (reqSeq !== this.playRequestSeq) return;
			this.loadAndPlayTrack(resolved, idx);
		});
	}

	setQueueAndPlay(songs: Track[], startIndex: number): void {
		this.clearReplayGap();
		const target = songs[startIndex];
		if (!target) {
			this.clearQueue();
			this.isPlaying = false;
			this.isLoading = false;
			this.currentTrack = null;
			this.currentQueueIndex = -1;
			return;
		}
		const currentVersion = normalizeVersionId(this.currentTrack?.versionId);
		const targetVersion = normalizeVersionId(target.versionId);
		const wasSameTrack =
			this.currentTrack?.id === target.id &&
			currentVersion === targetVersion &&
			(this.currentTrack?.broadcastId ?? null) === (target.broadcastId ?? null) &&
			Boolean(this.currentTrack?.broadcastLive) === Boolean(target.broadcastLive) &&
			Boolean(this.currentTrack?.clipPreview) === Boolean(target.clipPreview) &&
			Boolean(htmlAudio.getAudioElement()?.src);
		if (wasSameTrack) {
			this.setQueue(songs, startIndex);
			if (target.startTime !== undefined) {
				this.seek(target.startTime, false);
			}
			this.isLoading = false;
			this.isBuffering = false;
			if (!this.isPlaying) this.play();
			return;
		}
		// Update queue without setting currentTrack yet so AudioProvider does not
		// fire a premature load(startTime=0) before withSavedStart() resolves.
		const resolvedQueue = songs.map((t) => ({ ...t, url: resolveMediaUrl(t.url) }));
		this.queue = resolvedQueue;
		this.currentQueueIndex = startIndex;
		this.isLoading = true;
		this.isBuffering = false;
		const reqSeq = ++this.playRequestSeq;
		const queuedTarget = resolvedQueue[startIndex] ?? target;
		void this.withSavedStart(queuedTarget).then((resolved) => {
			if (reqSeq !== this.playRequestSeq) return;
			this.loadAndPlayTrack(resolved, startIndex);
		});
	}

	handleTrackEnd(): void {
		if (this.autoAdvance) {
			this.next();
		} else {
			this.pause();
		}
	}

	// ── Queue actions ───────────────────────────────────────────────────────

	setQueue(tracks: Track[], startIndex = 0): void {
		this.clearReplayGap();
		const resolvedTracks = tracks.map((t) => ({ ...t, url: resolveMediaUrl(t.url) }));
		const current = resolvedTracks[startIndex] ?? null;
		if (
			current &&
			typeof current.clipStart === 'number' &&
			typeof current.clipEnd === 'number' &&
			current.clipEnd > current.clipStart
		) {
			this.setClipRange(current.clipStart, current.clipEnd);
		} else {
			this.clearClipRange();
		}
		this.queue = resolvedTracks;
		this.currentQueueIndex = current ? startIndex : -1;
		this.currentTrack = current;
	}

	clearQueue(): void {
		this.queue = [];
	}

	// ── Control actions ─────────────────────────────────────────────────────

	setVolume(params: { volume: number }): void {
		this.volume = params.volume;
		this.isMuted = params.volume === 0;
		if (canUseDOM() && Number.isFinite(params.volume)) {
			publishPreferencesPatch({ volume: params.volume });
		}
	}

	toggleMute(): void {
		this.isMuted = !this.isMuted;
	}

	setPlaybackRate(rate: number): void {
		if (this.duration && htmlAudio.isLive(this.duration)) return;
		this.playbackRate = Math.max(0.25, Math.min(2, rate));
	}

	setDefaultPlaybackRate(rate: number): void {
		this.setPlaybackRate(rate);
		if (canUseDOM()) {
			try {
				localStorage.setItem(PLAYBACK_RATE_STORAGE_KEY, String(rate));
			} catch {
				/* ignore */
			}
			if (isValidPlaybackRate(rate)) {
				publishPreferencesPatch({ playbackRate: rate });
			}
		}
	}

	setSeekStep(step: number): void {
		if ([5, 10, 15, 30].includes(step)) {
			this.seekStep = step;
			if (canUseDOM()) {
				try {
					localStorage.setItem(SEEK_STEP_STORAGE_KEY, String(step));
				} catch {
					/* ignore */
				}
				publishPreferencesPatch({ seekStep: step as 5 | 10 | 15 | 30 });
			}
		}
	}

	setAutoAdvance(val: boolean): void {
		this.autoAdvance = val;
		if (canUseDOM()) {
			try {
				localStorage.setItem(AUTO_ADVANCE_STORAGE_KEY, String(val));
			} catch {
				/* ignore */
			}
			publishPreferencesPatch({ autoAdvance: val });
		}
	}

	setWakeLockEnabled(val: boolean): void {
		this.wakeLockEnabled = val;
		if (canUseDOM()) {
			try {
				localStorage.setItem(WAKE_LOCK_STORAGE_KEY, String(val));
			} catch {
				/* ignore */
			}
			publishPreferencesPatch({ wakeLock: val });
		}
	}

	applySyncedPreferences(prefs: {
		seekStep?: number | null;
		playbackRate?: number | null;
		autoAdvance?: boolean | null;
		wakeLock?: boolean | null;
		volume?: number | null;
	}): void {
		if (typeof prefs.seekStep === 'number' && [5, 10, 15, 30].includes(prefs.seekStep)) {
			this.seekStep = prefs.seekStep;
			if (canUseDOM()) {
				try {
					localStorage.setItem(SEEK_STEP_STORAGE_KEY, String(prefs.seekStep));
				} catch {
					/* ignore */
				}
			}
		}
		if (isValidPlaybackRate(prefs.playbackRate)) {
			this.setPlaybackRate(prefs.playbackRate);
			if (canUseDOM()) {
				try {
					localStorage.setItem(PLAYBACK_RATE_STORAGE_KEY, String(prefs.playbackRate));
				} catch {
					/* ignore */
				}
			}
		}
		if (typeof prefs.autoAdvance === 'boolean') {
			this.autoAdvance = prefs.autoAdvance;
			if (canUseDOM()) {
				try {
					localStorage.setItem(AUTO_ADVANCE_STORAGE_KEY, String(prefs.autoAdvance));
				} catch {
					/* ignore */
				}
			}
		}
		if (typeof prefs.wakeLock === 'boolean') {
			this.wakeLockEnabled = prefs.wakeLock;
			if (canUseDOM()) {
				try {
					localStorage.setItem(WAKE_LOCK_STORAGE_KEY, String(prefs.wakeLock));
				} catch {
					/* ignore */
				}
			}
		}
		if (typeof prefs.volume === 'number' && Number.isFinite(prefs.volume)) {
			const clamped = Math.max(0, Math.min(1, prefs.volume));
			const wasMuted = this.isMuted;
			this.volume = clamped;
			// Muted state is local UI state and isn't part of synced volume. A remote volume
			// refresh must not silently unmute a player the user explicitly muted.
			if (clamped === 0) this.isMuted = true;
			else if (!wasMuted) this.isMuted = false;
		}
		this.saveToStorage();
	}

	changeRepeatMode(): void {
		const modes: RepeatMode[] = ['none', 'one', 'all'];
		const i = modes.indexOf(this.repeatMode);
		this.repeatMode = modes[(i + 1) % modes.length] as RepeatMode;
	}

	setRepeatMode(mode: RepeatMode): void {
		this.repeatMode = mode;
	}

	startSleepTimer(duration: number | 'end_of_track'): void {
		if (duration === 'end_of_track') {
			this.sleepTimerEndOnTrack = true;
			this.sleepTimerEndsAt = null;
			this.sleepTimerRemainingSec = 0;
		} else {
			this.sleepTimerEndOnTrack = false;
			this.sleepTimerEndsAt = Date.now() + duration * 60 * 1000;
			this.sleepTimerRemainingSec = duration * 60;
		}
	}

	cancelSleepTimer(): void {
		this.sleepTimerEndsAt = null;
		this.sleepTimerEndOnTrack = false;
		this.sleepTimerRemainingSec = 0;
		this.replayGap = null;
	}

	shuffle(): void {
		if (!this.queue.length || this.queue.length < 2 || !this.currentTrack) return;
		const shuffled = this.queue.filter((_, i) => i !== this.currentQueueIndex);
		for (let i = shuffled.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
		}
		this.queue = [this.currentTrack, ...shuffled];
		this.currentQueueIndex = 0;
		this.shuffleEnabled = true;
	}

	unshuffle(): void {
		this.shuffleEnabled = false;
	}

	// ── State actions ───────────────────────────────────────────────────────

	updateTrackMetadata(patch: Partial<Track>): void {
		if (!this.currentTrack) return;
		const broadcastId = this.currentTrack.broadcastId;
		this.currentTrack = { ...this.currentTrack, ...patch };
		this.queue = this.queue.map((track) =>
			track.broadcastId === broadcastId ? { ...track, ...patch } : track
		);
		this.saveToStorage();
	}

	setCurrentTrack(track: Track | null): void {
		if (!track) {
			this.currentTrack = null;
			this.currentQueueIndex = -1;
			this.isPlaying = false;
			this.currentTime = 0;
			this.duration = 0;
			this.queue = [];
			this.isLoading = false;
			this.isError = false;
			this.errorMessage = null;
			return;
		}
		const resolvedTrack: Track = { ...track, url: resolveMediaUrl(track.url) };
		if (
			this.currentTrack?.id === resolvedTrack.id &&
			normalizeVersionId(this.currentTrack?.versionId) ===
				normalizeVersionId(resolvedTrack.versionId)
		) {
			return;
		}
		this.currentTrack = resolvedTrack;
		this.queue = [resolvedTrack];
		this.currentQueueIndex = 0;
		this.isLoading = true;
		this.isPlaying = false;
		this.currentTime = 0;
		this.duration = 0;
		this.isError = false;
		this.errorMessage = null;
		this.loadAndPlayTrack(resolvedTrack, 0);
	}

	/**
	 * Remove a broadcast that disappeared on the server. This is deliberately
	 * stronger than pause: a deleted broadcast must leave no current track,
	 * queue, progress or audio source behind, as if it was never played.
	 */
	async removeBroadcast(broadcastId: string): Promise<void> {
		if (
			!this.currentTrack?.broadcastId ||
			String(this.currentTrack.broadcastId) !== String(broadcastId)
		) {
			return;
		}

		this.isPlaying = false;
		htmlAudio.pause();
		htmlAudio.stop();
		this.currentTrack = null;
		this.queue = [];
		this.currentQueueIndex = -1;
		this.currentTime = 0;
		this.duration = 0;
		this.progress = 0;
		this.bufferedTime = 0;
		this.isPlaying = false;
		this.isLoading = false;
		this.isBuffering = false;
		this.isError = false;
		this.errorMessage = null;
		this.clearClipRange();
		this.lastSeekFrom = null;
		this.undoSeekAvailable = false;
		this.undoSeekKind = 'audio';
		this.replayGap = null;
		if (this.undoTimer) {
			clearTimeout(this.undoTimer);
			this.undoTimer = null;
		}
		this.cancelSleepTimer();
		try {
			await db.progress.delete(broadcastProgressKey(String(broadcastId)));
		} catch {
			/* local progress cleanup is best-effort */
		}
		this.saveToStorage();
	}

	/** Called by AudioProvider to sync audio element time into state. */
	syncTime(currentTime: number, duration: number): void {
		this.currentTime = currentTime;
		// Audio elements report NaN/0 before metadata is available. Never let
		// that erase the duration we already know from the database/local cache.
		if (Number.isFinite(duration) && duration > 0) this.duration = duration;
		this.progress = this.duration > 0 ? (currentTime / this.duration) * 100 : 0;
	}

	setError(message: string | null): void {
		this.isError = !!message;
		this.errorMessage = message;
		this.isLoading = false;
		this.isPlaying = false;
	}

	setNotice(message: string | null, durationMs = 6000): void {
		if (this.noticeTimer) {
			clearTimeout(this.noticeTimer);
			this.noticeTimer = null;
		}
		this.noticeMessage = message;
		if (message && durationMs > 0 && canUseDOM()) {
			this.noticeTimer = setTimeout(() => {
				this.noticeMessage = null;
				this.noticeTimer = null;
			}, durationMs);
		}
	}

	/** Apply auto-advanced track metadata when AudioProvider has already swapped HTMLAudioElement. */
	applyAutoAdvanceTrack(track: Track, queueIndex: number): void {
		const resolvedTrack: Track = { ...track, url: resolveMediaUrl(track.url) };
		const isLiveStream =
			resolvedTrack.live === true ||
			(resolvedTrack.duration !== undefined && htmlAudio.isLive(resolvedTrack.duration));

		this.currentTrack = resolvedTrack;
		this.currentQueueIndex = queueIndex;
		if (
			typeof resolvedTrack.clipStart === 'number' &&
			typeof resolvedTrack.clipEnd === 'number' &&
			resolvedTrack.clipEnd > resolvedTrack.clipStart
		) {
			this.setClipRange(resolvedTrack.clipStart, resolvedTrack.clipEnd);
		} else {
			this.clearClipRange();
		}
		this.duration = resolvedTrack.duration ?? 0;
		this.currentTime = resolvedTrack.startTime ?? 0;
		this.progress = this.duration > 0 ? (this.currentTime / this.duration) * 100 : 0;
		this.isError = false;
		this.errorMessage = null;
		this.setNotice(null);
		this.isLoading = false;
		this.isBuffering = false;
		this.isPlaying = true;
		if (isLiveStream && this.playbackRate !== 1) this.playbackRate = 1;
	}

	/**
	 * Sets state to signal the provider to load and play a track.
	 * The actual audio loading is handled by AudioProvider via $effect.
	 */
	loadAndPlayTrack(track: Track, queueIndex: number): void {
		this.replayGap = null;
		this.playRequestSeq += 1;
		const resolvedTrack: Track = { ...track, url: resolveMediaUrl(track.url) };
		const isLiveStream =
			resolvedTrack.live === true ||
			(resolvedTrack.duration !== undefined && htmlAudio.isLive(resolvedTrack.duration));

		this.currentTrack = resolvedTrack;
		this.currentQueueIndex = queueIndex;
		if (
			typeof resolvedTrack.clipStart === 'number' &&
			typeof resolvedTrack.clipEnd === 'number' &&
			resolvedTrack.clipEnd > resolvedTrack.clipStart
		) {
			this.setClipRange(resolvedTrack.clipStart, resolvedTrack.clipEnd);
		} else {
			this.clearClipRange();
		}
		this.duration = resolvedTrack.duration ?? 0;
		this.currentTime = resolvedTrack.startTime ?? 0;
		this.progress = this.duration > 0 ? (this.currentTime / this.duration) * 100 : 0;
		this.isError = false;
		this.errorMessage = null;
		this.setNotice(null);

		if (isLiveStream && this.playbackRate !== 1) this.playbackRate = 1;

		// Signal provider: set isPlaying=true to trigger load+play effect.
		// Keep isLoading until the provider reports canplay/error, otherwise
		// the spinner flashes for one frame and the play guard is bypassed.
		this.isLoading = true;
		this.isBuffering = false;
		this.isPlaying = true;
	}
}

export const audioStore = new AudioStore();
