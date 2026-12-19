export type Track = {
	id?: string | number;
	url: string;
	title?: string;
	artist?: string;
	artwork?: string;
	/** Optional BlurHash for the artwork placeholder. */
	blurhash?: string | null;
	images?: string[];
	duration?: number;
	album?: string;
	/** Real volume ID (UUID) — separate from album title */
	volumeId?: string;
	/** Book ID (UUID) — for building navigation links */
	bookId?: string;
	genre?: string;
	live?: boolean;
	/** Start playback from this position in seconds (used for resume) */
	startTime?: number;
	/** Audio version selected for this track; undefined means the default version. */
	versionId?: string;
	/** Optional bookmark fragment start/end in seconds. */
	clipStart?: number | null;
	clipEnd?: number | null;
	/** Server-vs-client clock skew in ms (Date.now() - serverNow) for live broadcasts. */
	clockSkewMs?: number;
	/** Host-controlled live playback anchor position in seconds. */
	broadcastPlaybackPosition?: number | null;
	/** Epoch ms (server clock) when the host playback anchor was last updated. */
	broadcastPlaybackUpdatedAt?: number | null;
	/** Whether the host playback is currently playing. */
	broadcastPlaybackPlaying?: boolean;
	/** Whether broadcast spoilers (illustrations & future moments) are hidden. */
	broadcastSpoilersHidden?: boolean;
	[key: string]: unknown;
};

import { createLogger } from './logger';
import { opfsAudioFileName } from './audio-version';
import { getMediaUrlCandidates } from './utils/mirror';
import { reportUnavailableMedia } from './client/media-error-reporter';
const log = createLogger('Audio');

type LoadParams = {
	url: string;
	id?: string | number;
	versionId?: string | null;
	startTime?: number;
	isLiveStream?: boolean;
};

type SetVolumeParams = {
	volume: number;
	fadeTime?: number;
};

type FadeVolumeParams = {
	audio: HTMLAudioElement;
	targetVolume: number;
	duration: number;
};

class HtmlAudio {
	private audio: HTMLAudioElement | null = null;
	private isInitialized = false;
	private playPromise: Promise<void> | null = null;
	private lastVolume = 1;
	private fadeTimeout: ReturnType<typeof setTimeout> | null = null;
	private retryAttempts = 0;
	private readonly maxRetries = 3;
	private readonly eventTarget = new EventTarget();
	private readonly LOAD_TIMEOUT_LIVE = 60_000;
	private readonly LOAD_TIMEOUT_NORMAL = 30_000;
	private readonly FADE_UPDATE_INTERVAL = 16;

	init(): void {
		if (this.isInitialized || !this.isClient()) return;
		this.isInitialized = true;
		if (this.isClient()) {
			this.audio = new Audio();
			this.setupEventListeners();
		}
	}

	private setupEventListeners(): void {
		if (!this.isClient()) return;
		const audio = this.ensureAudio();
		if (!audio) return;

		audio.addEventListener('error', () => {
			// AudioProvider owns retries; retrying here as well caused two
			// concurrent reloads for one failure.
			this.eventTarget.dispatchEvent(new CustomEvent('audioError'));
		});

		audio.addEventListener('playing', () => {
			this.retryAttempts = 0;
			this.eventTarget.dispatchEvent(new CustomEvent('bufferingEnd'));
			this.eventTarget.dispatchEvent(new CustomEvent('playbackStarted'));
		});

		audio.addEventListener('canplaythrough', () => {
			this.retryAttempts = 0;
			this.eventTarget.dispatchEvent(new CustomEvent('bufferingEnd'));
		});

		audio.addEventListener('waiting', () => {
			this.eventTarget.dispatchEvent(new CustomEvent('bufferingStart'));
		});

		audio.addEventListener('progress', () => {
			const buffered = audio.buffered;
			const currentTime = audio.currentTime;
			let bufferedEnd = 0;
			if (buffered.length === 0) return;

			for (let i = buffered.length - 1; i >= 0; i--) {
				if (buffered.start(i) <= currentTime) {
					bufferedEnd = buffered.end(i);
					break;
				}
			}
			if (bufferedEnd === 0) bufferedEnd = buffered.end(0);
			if (bufferedEnd > 0) {
				this.eventTarget.dispatchEvent(
					new CustomEvent('bufferUpdate', { detail: { bufferedTime: bufferedEnd } })
				);
			}
		});
	}

	private currentBlobUrl: string | null = null;
	private loadSeq = 0;
	private abortPendingLoad: (() => void) | null = null;
	private isSwitching = false;

	getIsSwitching(): boolean {
		return this.isSwitching;
	}

	private shouldUseCors(url: string): boolean {
		if (!url || url.startsWith('blob:') || url.startsWith('data:')) return false;
		if (url.startsWith('/')) return true;
		try {
			const parsed = new URL(url, window.location.origin);
			return parsed.protocol === 'http:' || parsed.protocol === 'https:';
		} catch {
			return false;
		}
	}

	private applyCorsMode(audio: HTMLAudioElement, url: string, useCors: boolean): void {
		if (useCors && this.shouldUseCors(url)) {
			audio.crossOrigin = 'anonymous';
		} else {
			audio.removeAttribute('crossorigin');
		}
	}

	private async resolveLocalBlobUrl(
		url: string,
		id?: string | number,
		versionId?: string | null
	): Promise<string | null> {
		if (!this.isClient()) return null;
		if (id) {
			const fileName = opfsAudioFileName(String(id), versionId);
			try {
				const opfsRoot = await navigator.storage.getDirectory();
				const fileHandle = await opfsRoot.getFileHandle(fileName);
				const file = await fileHandle.getFile();
				return URL.createObjectURL(file);
			} catch {
				// Fall through to CacheStorage check.
			}
		}
		if (typeof caches === 'undefined') return null;
		try {
			const cache = await caches.open('audio-cache');
			const candidates = [url, ...getMediaUrlCandidates(url)];
			for (const candidate of candidates) {
				if (!candidate) continue;
				const cachedResponse = await cache.match(candidate, {
					ignoreSearch: true,
					ignoreVary: true
				});
				if (cachedResponse) {
					const blob = await cachedResponse.blob();
					return URL.createObjectURL(blob);
				}
			}
		} catch (err) {
			log.warn('Не удалось прочитать аудио из кэша/OPFS:', err);
		}
		return null;
	}

	async isAudioAvailableOffline(params: {
		url: string;
		id?: string | number;
		versionId?: string | null;
	}): Promise<boolean> {
		if (!this.isClient()) return false;
		const { url, id, versionId } = params;
		if (id) {
			const fileName = opfsAudioFileName(String(id), versionId);
			try {
				const opfsRoot = await navigator.storage.getDirectory();
				await opfsRoot.getFileHandle(fileName);
				return true;
			} catch {
				// Fall through to CacheStorage check.
			}
		}
		if (typeof caches === 'undefined') return false;
		try {
			const cache = await caches.open('audio-cache');
			const candidates = [url, ...getMediaUrlCandidates(url)];
			for (const candidate of candidates) {
				if (!candidate) continue;
				const match = await cache.match(candidate, { ignoreSearch: true, ignoreVary: true });
				if (match) return true;
			}
		} catch {
			return false;
		}
		return false;
	}

	async prepareTrackSource(params: {
		url: string;
		id?: string | number;
		versionId?: string | null;
		isLiveStream?: boolean;
	}): Promise<{ resolvedUrl: string; createdBlobUrl: string | null; isLocal: boolean }> {
		const { url, id, versionId, isLiveStream = false } = params;
		if (!this.isClient()) {
			return { resolvedUrl: url, createdBlobUrl: null, isLocal: false };
		}
		if (!isLiveStream) {
			const createdBlobUrl = await this.resolveLocalBlobUrl(url, id, versionId);
			if (createdBlobUrl) {
				return { resolvedUrl: createdBlobUrl, createdBlobUrl, isLocal: true };
			}
		}
		const candidates = getMediaUrlCandidates(url);
		return {
			resolvedUrl: candidates[0] || url,
			createdBlobUrl: null,
			isLocal: false
		};
	}

	/** Synchronous track swap for auto-advance inside `ended` to preserve mobile/PWA audio focus. */
	swapPreparedTrack(params: {
		resolvedUrl: string;
		createdBlobUrl: string | null;
		startTime?: number;
		isLiveStream?: boolean;
	}): void {
		this.ifClient(() => {
			const audio = this.ensureAudio();
			this.loadSeq++;
			this.abortPendingLoad?.();
			this.abortPendingLoad = null;
			this.isSwitching = true;
			this.retryAttempts = 0;

			if (this.currentBlobUrl && this.currentBlobUrl !== params.createdBlobUrl) {
				URL.revokeObjectURL(this.currentBlobUrl);
				this.currentBlobUrl = null;
			}
			if (params.createdBlobUrl) {
				this.currentBlobUrl = params.createdBlobUrl;
			}

			this.applyCorsMode(audio, params.resolvedUrl, !params.createdBlobUrl);
			audio.src = params.resolvedUrl;
			audio.preload = 'metadata';

			const targetStart =
				typeof params.startTime === 'number' &&
				Number.isFinite(params.startTime) &&
				params.startTime > 0 &&
				!params.isLiveStream
					? params.startTime
					: 0;
			if (targetStart > 0) {
				const applyStart = () => {
					if (audio.readyState >= 1) {
						try {
							audio.currentTime = targetStart;
						} catch {
							/* ignore before metadata */
						}
					}
					audio.removeEventListener('loadedmetadata', applyStart);
				};
				audio.addEventListener('loadedmetadata', applyStart, { once: true });
			}

			audio.load();
			this.isSwitching = false;
		});
	}

	cleanup(): void {
		this.loadSeq++;
		this.abortPendingLoad?.();
		this.abortPendingLoad = null;
		if (this.audio) {
			this.audio.pause();
			this.audio.removeAttribute('src');
			this.audio.load();
		}
		if (this.fadeTimeout) {
			clearTimeout(this.fadeTimeout);
			this.fadeTimeout = null;
		}
		if (this.currentBlobUrl) {
			URL.revokeObjectURL(this.currentBlobUrl);
			this.currentBlobUrl = null;
		}
		this.playPromise = null;
	}

	getAudioElement(): HTMLAudioElement | null {
		if (!this.isClient()) return null;
		return this.audio;
	}

	private isClient(): boolean {
		return typeof window !== 'undefined' && !!window.document;
	}

	private ensureAudio(): HTMLAudioElement {
		if (!this.isClient()) throw new Error('Audio module not available on server side');
		if (!this.audio) throw new Error('Audio module not initialized');
		return this.audio;
	}

	private ifClient<T>(fn: () => T): T | undefined {
		if (!this.isClient()) return;
		return fn();
	}

	async load(params: LoadParams): Promise<void> {
		const { url, id, versionId, startTime = 0, isLiveStream = false } = params;
		const result = this.ifClient(() => this._load({ url, id, versionId, startTime, isLiveStream }));
		if (result) await result;
	}

	private async _load(params: {
		url: string;
		id?: string | number;
		versionId?: string | null;
		startTime: number;
		isLiveStream: boolean;
	}): Promise<void> {
		const { url, id, versionId, startTime, isLiveStream } = params;
		const audio = this.ensureAudio();
		if (!audio) return;

		const seq = ++this.loadSeq;
		this.abortPendingLoad?.();
		this.abortPendingLoad = null;

		try {
			this.retryAttempts = 0;

			let finalUrl = url;
			let createdBlobUrl: string | null = null;
			if (!isLiveStream) {
				createdBlobUrl = await this.resolveLocalBlobUrl(url, id, versionId);
				if (createdBlobUrl) finalUrl = createdBlobUrl;
			}

			if (seq !== this.loadSeq) {
				if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
				return;
			}

			// Clean up previous blob URL if we are loading a new one
			if (this.currentBlobUrl && this.currentBlobUrl !== finalUrl) {
				URL.revokeObjectURL(this.currentBlobUrl);
				this.currentBlobUrl = null;
			}
			if (finalUrl.startsWith('blob:')) {
				this.currentBlobUrl = finalUrl;
			}

			const urlsToTry = finalUrl.startsWith('blob:') ? [finalUrl] : getMediaUrlCandidates(finalUrl);
			const candidates = urlsToTry.length > 0 ? urlsToTry : [finalUrl];

			if (
				audio.src === candidates[0] ||
				(candidates.includes(audio.src) && finalUrl === url && audio.readyState >= 1)
			) {
				if (audio.currentTime !== startTime && !isLiveStream) audio.currentTime = startTime;
				return;
			}

			const attempts: Array<{ url: string; useCors: boolean }> = [];
			for (const candidateUrl of candidates) {
				if (this.shouldUseCors(candidateUrl)) {
					attempts.push({ url: candidateUrl, useCors: true });
					// Keep a non-CORS fallback in case a third-party mirror omits ACAO headers.
					if (!candidateUrl.startsWith('/')) {
						attempts.push({ url: candidateUrl, useCors: false });
					}
				} else {
					attempts.push({ url: candidateUrl, useCors: false });
				}
			}

			const loadTimeout = isLiveStream ? this.LOAD_TIMEOUT_LIVE : this.LOAD_TIMEOUT_NORMAL;
			let lastError: unknown = null;

			this.isSwitching = true;
			try {
				for (let idx = 0; idx < attempts.length; idx += 1) {
					const attempt = attempts[idx];
					if (seq !== this.loadSeq) return;

					audio.pause();
					this.applyCorsMode(audio, attempt.url, attempt.useCors);
					audio.src = attempt.url;
					audio.preload = 'metadata';

					try {
						await new Promise<void>((resolve, reject) => {
							let timeoutId: ReturnType<typeof setTimeout> | null = null;
							let isResolved = false;

							const cleanup = () => {
								if (timeoutId) {
									clearTimeout(timeoutId);
									timeoutId = null;
								}
								audio.removeEventListener('loadedmetadata', handleLoadSuccess);
								audio.removeEventListener('canplay', handleLoadSuccess);
								audio.removeEventListener('canplaythrough', handleLoadSuccess);
								audio.removeEventListener('error', handleErrorLoading);
								if (this.abortPendingLoad === handleAbort) {
									this.abortPendingLoad = null;
								}
							};

							const handleAbort = () => {
								if (isResolved) return;
								isResolved = true;
								cleanup();
								resolve();
							};

							const handleTimeout = () => {
								if (isResolved) return;
								isResolved = true;
								cleanup();
								if (seq !== this.loadSeq) {
									resolve();
									return;
								}
								reject(new Error(`Audio load timeout (${loadTimeout / 1000}s)`));
							};

							const handleLoadSuccess = () => {
								if (isResolved) return;
								isResolved = true;
								cleanup();
								if (seq !== this.loadSeq) {
									resolve();
									return;
								}
								if (startTime > 0 && !isLiveStream) audio.currentTime = startTime;
								resolve();
							};

							const handleErrorLoading = () => {
								if (isResolved) return;
								isResolved = true;
								cleanup();
								if (seq !== this.loadSeq) {
									resolve();
									return;
								}
								const error = audio.error;
								reject(
									new Error(
										`Audio load failed: ${error?.message || `code ${error?.code ?? 'unknown'}`}`
									)
								);
							};

							this.abortPendingLoad = handleAbort;
							timeoutId = setTimeout(handleTimeout, loadTimeout);
							audio.addEventListener('loadedmetadata', handleLoadSuccess);
							audio.addEventListener('canplay', handleLoadSuccess);
							audio.addEventListener('canplaythrough', handleLoadSuccess);
							audio.addEventListener('error', handleErrorLoading);
							audio.load();
						});
						lastError = null;
						break;
					} catch (err) {
						lastError = err;
						if (seq !== this.loadSeq) return;
						if (idx + 1 < attempts.length) {
							log.warn(`Audio candidate failed (${attempt.url}), trying fallback`);
						}
					}
				}
			} finally {
				if (seq === this.loadSeq) {
					this.isSwitching = false;
				}
			}

			if (lastError) {
				reportUnavailableMedia({
					kind: 'audio',
					originalUrl: url,
					attemptedUrls: attempts.map((a) => a.url),
					reason: lastError instanceof Error ? lastError.message : String(lastError)
				});
				throw lastError;
			}
		} catch (error) {
			if (seq !== this.loadSeq) return;
			log.error('Ошибка в процессе загрузки аудио:', error);
			throw error;
		}
	}

	async play(): Promise<void> {
		const result = this.ifClient(() => this._play());
		if (result) await result;
	}

	private async _play(): Promise<void> {
		if (!this.audio) throw new Error('Audio module not initialized');
		try {
			if (!this.audio.paused) return;
			this.playPromise = this.audio.play();
			await this.playPromise;
			this.playPromise = null;
		} catch (error) {
			this.playPromise = null;
			throw error;
		}
	}

	pause(): void {
		this.ifClient(() => {
			const audio = this.ensureAudio();
			audio.pause();
		});
	}

	/** Stop and detach the current source so a deleted track cannot resume. */
	stop(): void {
		this.loadSeq++;
		this.abortPendingLoad?.();
		this.abortPendingLoad = null;
		if (this.isClient() && this.audio) {
			this.audio.pause();
			this.audio.removeAttribute('src');
			this.audio.load();
		}
		if (this.fadeTimeout) {
			clearTimeout(this.fadeTimeout);
			this.fadeTimeout = null;
		}
		if (this.currentBlobUrl) {
			URL.revokeObjectURL(this.currentBlobUrl);
			this.currentBlobUrl = null;
		}
		this.playPromise = null;
	}

	setVolume(params: SetVolumeParams): void {
		const { volume, fadeTime = 0 } = params;
		this.ifClient(() => {
			const audio = this.ensureAudio();
			if (this.fadeTimeout) {
				clearTimeout(this.fadeTimeout);
				this.fadeTimeout = null;
			}
			if (fadeTime <= 0) {
				audio.volume = Math.max(0, Math.min(1, volume));
				if (volume > 0) this.lastVolume = volume;
				return;
			}
			this.fadeVolume({ audio, targetVolume: volume, duration: fadeTime });
		});
	}

	private fadeVolume(params: FadeVolumeParams): void {
		const { audio, targetVolume, duration } = params;
		if (!this.isClient()) return;
		const startVolume = audio.volume;
		const endVolume = Math.max(0, Math.min(1, targetVolume));
		const startTime = performance.now();

		const updateVolume = () => {
			const elapsed = performance.now() - startTime;
			const progress = Math.min(1, elapsed / duration);
			audio.volume = startVolume + (endVolume - startVolume) * progress;
			if (progress < 1) {
				this.fadeTimeout = setTimeout(updateVolume, this.FADE_UPDATE_INTERVAL);
			} else {
				if (endVolume > 0) this.lastVolume = endVolume;
				this.fadeTimeout = null;
			}
		};
		updateVolume();
	}

	setMuted(muted: boolean): void {
		this.ifClient(() => {
			const audio = this.ensureAudio();
			if (audio.muted === muted) return;
			audio.muted = muted;
		});
	}

	setCurrentTime(time: number): void {
		this.ifClient(() => {
			const audio = this.ensureAudio();
			const duration = audio.duration;
			if (Number.isNaN(duration)) return;
			const validTime =
				time >= 0 && time <= duration ? time : Math.max(0, Math.min(time, duration));
			if (audio.readyState >= audio.HAVE_METADATA) audio.currentTime = validTime;
		});
	}

	addEventListener(
		type: string,
		listener: EventListenerOrEventListenerObject | null,
		options?: boolean | AddEventListenerOptions
	): void {
		this.eventTarget.addEventListener(type, listener, options);
	}

	removeEventListener(
		type: string,
		callback: EventListenerOrEventListenerObject | null,
		options?: EventListenerOptions | boolean
	): void {
		this.eventTarget.removeEventListener(type, callback, options);
	}

	setPlaybackRate(rate: number): void {
		this.ifClient(() => {
			const audio = this.ensureAudio();
			if (this.isLive(audio.duration)) return;
			audio.playbackRate = Math.max(0.25, Math.min(2, rate));
		});
	}

	getPlaybackRate(): number {
		return (
			this.ifClient(() => {
				const a = this.ensureAudio();
				return a.playbackRate;
			}) ?? 1
		);
	}

	isLive(duration: number): boolean {
		if (duration === 0) return false;
		return (
			Number.isNaN(duration) ||
			duration === Number.POSITIVE_INFINITY ||
			duration === Number.NEGATIVE_INFINITY
		);
	}
}

export const htmlAudio = new HtmlAudio();

export { formatDuration } from '$lib/utils/time';
