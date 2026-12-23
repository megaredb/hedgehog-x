import { SvelteDate } from 'svelte/reactivity';
import { getCurrentOwnerId } from '$lib/features/offline-db/syncState';
import {
	sendListenHeartbeat,
	trackEvent,
	type ListenHeartbeatPayload
} from '$lib/features/client/analytics';
import { createLogger } from '$lib/shared/lib/logger';
import { formatLocalDateKey } from '$lib/entities/analytics';
import { syncEngine } from '$lib/features/services/syncEngine';
import type { ListeningSegment } from '$lib/entities/analytics';

const log = createLogger('ListeningTracker');

const HEARTBEAT_INTERVAL_MS = 30000; // Emit listening heartbeat every 30s of active playback
const MIN_FLUSH_SECONDS = 2; // Minimum threshold to record a session on pause/track change
const MAX_SINGLE_SESSION_SECONDS = 300; // Endpoint constraint: max 300s per ping
const MAX_FORWARD_STEP_SECONDS = 5;
const REWIND_THRESHOLD_SECONDS = 1.5;
const REWIND_WEIGHT = 3;
const REWIND_BOOST_SECONDS = 3;

interface ActiveSession {
	chapterId: string;
	versionId: string;
	bookId?: string;
	volumeId?: string;
	startedAt: number;
	accumulatedMs: number;
	lastTick: number;
	lastPosition: number | null;
	durationSeconds: number | null;
	heardRanges: Array<{ startSeconds: number; endSeconds: number }>;
	pendingSegments: ListeningSegment[];
}

export class ListeningTrackerService {
	private currentSession: ActiveSession | null = null;

	constructor() {
		if (typeof window !== 'undefined') {
			// The page may be torn down before an awaited queue write or a regular
			// fetch completes: use a keepalive request that survives unload.
			const flushOnUnload = () => void this.flush({ keepalive: true });
			window.addEventListener('beforeunload', flushOnUnload);
			window.addEventListener('pagehide', flushOnUnload);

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
	tick(
		chapterId: string,
		bookId?: string,
		volumeId?: string,
		versionId = 'default',
		positionSeconds?: number,
		durationSeconds?: number
	) {
		const now = Date.now();
		const position =
			typeof positionSeconds === 'number' &&
			Number.isFinite(positionSeconds) &&
			positionSeconds >= 0
				? positionSeconds
				: null;
		const duration =
			typeof durationSeconds === 'number' && Number.isFinite(durationSeconds) && durationSeconds > 0
				? durationSeconds
				: null;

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
				lastTick: now,
				lastPosition: position,
				durationSeconds: duration,
				heardRanges: [],
				pendingSegments: []
			};
			return;
		}

		// Keep bookId/volumeId up to date if resolved later
		if (!this.currentSession.bookId && bookId) this.currentSession.bookId = bookId;
		if (!this.currentSession.volumeId && volumeId) this.currentSession.volumeId = volumeId;
		if (duration !== null) this.currentSession.durationSeconds = duration;
		this.capturePosition(this.currentSession, position);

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
			const segments = this.takePendingSegments(this.currentSession);
			if (segments) payload.segments = segments;

			void this.dispatchSession(payload);
		}
	}

	/**
	 * Turns forward playback between two timeupdate ticks into a weighted listening
	 * range. A range already heard in this continuous session gets a 2x/3x weight;
	 * a backward seek adds a boost at its destination so rewound areas become peaks.
	 */
	private capturePosition(session: ActiveSession, position: number | null): void {
		const duration = session.durationSeconds;
		if (position === null) return;
		const previous = session.lastPosition;
		session.lastPosition = position;
		if (previous === null || !duration || duration <= 0) return;
		const delta = position - previous;
		if (delta > 0.05 && delta <= MAX_FORWARD_STEP_SECONDS) {
			const start = Math.max(0, Math.min(duration, previous));
			const end = Math.max(0, Math.min(duration, position));
			if (end - start < 0.05) return;
			const overlapCount = session.heardRanges.filter(
				(range) => range.endSeconds > start + 0.05 && range.startSeconds < end - 0.05
			).length;
			const weight = Math.min(3, 1 + overlapCount);
			this.appendPendingSegment(session, { startSeconds: start, endSeconds: end, weight });
			this.rememberHeardRange(session, start, end);
			return;
		}
		if (delta <= -REWIND_THRESHOLD_SECONDS && position < duration) {
			const end = Math.min(duration, position + Math.min(REWIND_BOOST_SECONDS, duration / 100));
			if (end - position >= 0.05) {
				this.appendPendingSegment(session, {
					startSeconds: position,
					endSeconds: end,
					weight: REWIND_WEIGHT
				});
			}
		}
	}

	private appendPendingSegment(session: ActiveSession, segment: ListeningSegment): void {
		const previous = session.pendingSegments.at(-1);
		if (
			previous &&
			previous.weight === segment.weight &&
			segment.startSeconds <= previous.endSeconds + 0.25
		) {
			previous.endSeconds = Math.max(previous.endSeconds, segment.endSeconds);
			return;
		}
		session.pendingSegments.push(segment);
	}

	private rememberHeardRange(
		session: ActiveSession,
		startSeconds: number,
		endSeconds: number
	): void {
		const merged: Array<{ startSeconds: number; endSeconds: number }> = [];
		const ranges = [...session.heardRanges, { startSeconds, endSeconds }].sort(
			(a, b) => a.startSeconds - b.startSeconds
		);
		for (const range of ranges) {
			const last = merged.at(-1);
			if (last && range.startSeconds <= last.endSeconds + 0.25) {
				last.endSeconds = Math.max(last.endSeconds, range.endSeconds);
			} else {
				merged.push({ ...range });
			}
		}
		session.heardRanges = merged;
	}

	private takePendingSegments(session: ActiveSession): ListeningSegment[] | null {
		if (session.pendingSegments.length === 0) return null;
		return session.pendingSegments.splice(0, session.pendingSegments.length);
	}

	/**
	 * Flushes any remaining accumulated listening seconds (on pause, ended, or unload).
	 */
	async flush(options: { keepalive?: boolean } = {}): Promise<void> {
		if (!this.currentSession) return;

		const seconds = Math.floor(this.currentSession.accumulatedMs / 1000);
		const chapterId = this.currentSession.chapterId;
		const versionId = this.currentSession.versionId;
		const bookId = this.currentSession.bookId;
		const volumeId = this.currentSession.volumeId;
		const startedAt = new SvelteDate(this.currentSession.startedAt).toISOString();
		const segments = this.takePendingSegments(this.currentSession);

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
			if (segments) payload.segments = segments;
			await this.dispatchSession(payload, options);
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
	async dispatchSession(session: ListenHeartbeatPayload, options: { keepalive?: boolean } = {}) {
		if (options.keepalive) {
			// Dispatch the keepalive request synchronously (before the first await)
			// so it is issued while the unload handler is still running.
			await this.dispatchDirect(session, { keepalive: true });
			return;
		}
		if (typeof indexedDB !== 'undefined') {
			// Write the session to the durable queue before attempting the network:
			// a crash or a cancelled request must not lose already-listened seconds.
			await this.enqueueOffline(session);
			if (syncEngine.isNetworkAvailable()) await this.flushOfflineQueue();
			return;
		}
		await this.dispatchDirect(session);
	}

	private async dispatchDirect(
		session: ListenHeartbeatPayload,
		options: { keepalive?: boolean } = {}
	) {
		if (!syncEngine.isNetworkAvailable()) {
			await this.enqueueOffline(session);
			return;
		}

		try {
			const ok = await sendListenHeartbeat(session, options);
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
