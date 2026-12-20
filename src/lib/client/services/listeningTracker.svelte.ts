import { SvelteDate } from 'svelte/reactivity';
import { getCurrentOwnerId } from '$lib/client/db/syncState';
import {
	sendListenHeartbeat,
	trackEvent,
	type ListenHeartbeatPayload
} from '$lib/client/analytics';
import { createLogger } from '$lib/logger';
import { formatLocalDateKey } from '$lib/analytics/stats';
import { syncEngine } from './syncEngine';

const log = createLogger('ListeningTracker');

const HEARTBEAT_INTERVAL_MS = 30000; // Emit listening heartbeat every 30s of active playback
const MIN_FLUSH_SECONDS = 2; // Minimum threshold to record a session on pause/track change
const MAX_SINGLE_SESSION_SECONDS = 300; // Endpoint constraint: max 300s per ping

interface ActiveSession {
	chapterId: string;
	versionId: string;
	bookId?: string;
	volumeId?: string;
	startedAt: number;
	accumulatedMs: number;
	lastTick: number;
}

export class ListeningTrackerService {
	private currentSession: ActiveSession | null = null;

	constructor() {
		if (typeof window !== 'undefined') {
			window.addEventListener('beforeunload', () => void this.flush());

			if (typeof document !== 'undefined') {
				document.addEventListener('visibilitychange', () => {
					// A tab/app switch is not a pause: the audio keeps playing, so the
					// current session stays open. Only pause/ended/track change/unload
					// close it. Returning to the tab just resumes queued uploads.
					if (document.visibilityState !== 'hidden' && syncEngine.isNetworkAvailable()) {
						void this.flushOfflineQueue();
					}
				});
			}

			// Initial queue flush attempt if online (browser only).
			if (typeof indexedDB !== 'undefined' && syncEngine.isNetworkAvailable()) {
				setTimeout(() => void this.flushOfflineQueue(), 2000);
			}
		}
	}

	/**
	 * Ticks listening playback progress during active playback.
	 * Automatically rotates and emits when HEARTBEAT_INTERVAL_MS is reached.
	 */
	tick(chapterId: string, bookId?: string, volumeId?: string, versionId = 'default') {
		const now = Date.now();

		if (
			!this.currentSession ||
			this.currentSession.chapterId !== chapterId ||
			this.currentSession.versionId !== versionId
		) {
			// Flush previous session if switching tracks or versions
			void this.flush();
			this.currentSession = {
				chapterId,
				versionId,
				bookId,
				volumeId,
				startedAt: now,
				accumulatedMs: 0,
				lastTick: now
			};
			return;
		}

		// Keep bookId/volumeId up to date if resolved later
		if (!this.currentSession.bookId && bookId) this.currentSession.bookId = bookId;
		if (!this.currentSession.volumeId && volumeId) this.currentSession.volumeId = volumeId;

		const delta = Math.min(Math.max(0, now - this.currentSession.lastTick), 2000);
		this.currentSession.accumulatedMs += delta;
		this.currentSession.lastTick = now;

		if (this.currentSession.accumulatedMs >= HEARTBEAT_INTERVAL_MS) {
			const secondsToEmit = Math.floor(this.currentSession.accumulatedMs / 1000);
			this.currentSession.accumulatedMs -= secondsToEmit * 1000;

			const payload: ListenHeartbeatPayload = {
				chapterId: this.currentSession.chapterId,
				versionId: this.currentSession.versionId,
				bookId: this.currentSession.bookId,
				volumeId: this.currentSession.volumeId,
				listenedSeconds: Math.min(secondsToEmit, MAX_SINGLE_SESSION_SECONDS),
				startedAt: new SvelteDate(this.currentSession.startedAt).toISOString(),
				dateKey: formatLocalDateKey(this.currentSession.startedAt)
			};

			void this.dispatchSession(payload);
		}
	}

	/**
	 * Flushes any remaining accumulated listening seconds (on pause, ended, or unload).
	 */
	async flush(): Promise<void> {
		if (!this.currentSession) return;

		const seconds = Math.floor(this.currentSession.accumulatedMs / 1000);
		const chapterId = this.currentSession.chapterId;
		const versionId = this.currentSession.versionId;
		const bookId = this.currentSession.bookId;
		const volumeId = this.currentSession.volumeId;
		const startedAt = new SvelteDate(this.currentSession.startedAt).toISOString();

		this.currentSession = null;

		if (seconds >= MIN_FLUSH_SECONDS) {
			const payload: ListenHeartbeatPayload = {
				chapterId,
				versionId,
				bookId,
				volumeId,
				listenedSeconds: Math.min(seconds, MAX_SINGLE_SESSION_SECONDS),
				startedAt,
				dateKey: formatLocalDateKey(startedAt)
			};
			await this.dispatchSession(payload);
		}
	}

	/** Drops the in-memory session so logout cannot send it under the next user. */
	reset() {
		this.currentSession = null;
	}

	/**
	 * Dispatches a listening session to the server, or queues it locally (coalesced
	 * up to 300s per chunk) if offline/force-offline/failed.
	 */
	async dispatchSession(session: ListenHeartbeatPayload) {
		if (!syncEngine.isNetworkAvailable()) {
			await this.enqueueOffline(session);
			return;
		}

		try {
			const ok = await sendListenHeartbeat(session);
			if (ok) {
				trackEvent('audio_listen', {
					chapterId: session.chapterId,
					bookId: session.bookId,
					seconds: session.listenedSeconds
				});
				log.debug(`Recorded ${session.listenedSeconds}s listening for ${session.chapterId}`);
			} else {
				await this.enqueueOffline(session);
			}
		} catch (err) {
			log.warn('Failed to send listening heartbeat, queuing offline:', err);
			await this.enqueueOffline(session);
		}
	}

	/**
	 * Saves an unsubmitted listening session into Dexie offline syncQueue,
	 * coalescing consecutive chunks of the same session up to 300 seconds.
	 */
	private async enqueueOffline(session: ListenHeartbeatPayload) {
		if (typeof indexedDB === 'undefined') return;

		try {
			await syncEngine.enqueueListenSession(session, await getCurrentOwnerId());
			log.debug(`Saved ${session.listenedSeconds}s listening session to offline syncQueue`);
		} catch (err) {
			log.warn('Failed to save listening session to syncQueue:', err);
		}
	}

	/**
	 * Flushes all pending offline listening sessions to the server in chunks of <= 100.
	 */
	async flushOfflineQueue(fetchFn: typeof fetch = fetch) {
		if (typeof indexedDB === 'undefined') return;
		if (!syncEngine.isNetworkAvailable()) return;

		try {
			const res = await syncEngine.flushListenSessions(fetchFn);
			if (res.synced > 0) {
				log.info(`Successfully flushed ${res.synced} offline listening session chunk(s) to server`);
			}
		} catch (err) {
			log.warn('Error flushing offline listening queue:', err);
		}
	}
}

export const listeningTracker = new ListeningTrackerService();
