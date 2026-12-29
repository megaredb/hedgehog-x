import type { Track } from '$lib/entities/audio';
import {
	PRESENCE_HEARTBEAT_MS,
	PRESENCE_TITLE_MAX,
	type PresenceTrack,
	type PresenceTrackKind
} from '$lib/shared/lib/presence';

/** Classifies the active track for admin display: broadcast -> clip -> audiobook chapter. */
export function presenceTrackKind(track: Track): PresenceTrackKind {
	if (track.broadcastId || track.broadcastHref || track.broadcastTitle || track.broadcastLive) {
		return 'broadcast';
	}
	if (track.clipStart != null || track.clipEnd != null) return 'clip';
	return 'chapter';
}

export function buildPresenceTrack(
	track: Track | null | undefined,
	isPlaying: boolean
): PresenceTrack | null {
	if (!track) return null;
	const rawTitle =
		(typeof track.title === 'string' && track.title.trim()) ||
		(typeof track.broadcastTitle === 'string' && track.broadcastTitle.trim()) ||
		(typeof track.album === 'string' && track.album.trim()) ||
		'';
	if (!rawTitle) return null;
	return {
		title: rawTitle.slice(0, PRESENCE_TITLE_MAX),
		kind: presenceTrackKind(track),
		isPlaying
	};
}

export interface PresenceHeartbeatHandle {
	/** Send immediately if the current state is eligible (visible page or active playback). */
	notify(): void;
	stop(): void;
}

export interface PresenceHeartbeatOptions {
	getTrack: () => Track | null;
	getIsPlaying: () => boolean;
	/** Return true while offline mode / connectivity makes heartbeats pointless. */
	isBlocked?: () => boolean;
	intervalMs?: number;
}

function createClientId(): string {
	if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
		return crypto.randomUUID();
	}
	return `client-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Sends page/player presence while the tab is visible or audio is playing.
 * Hidden idle tabs stop renewing and expire after the server TTL; returning
 * to the tab sends immediately. Browser APIs are used only inside start().
 */
export function startPresenceHeartbeat(options: PresenceHeartbeatOptions): PresenceHeartbeatHandle {
	if (typeof window === 'undefined' || typeof document === 'undefined') {
		return { notify() {}, stop() {} };
	}
	const { getTrack, getIsPlaying, isBlocked = () => false } = options;
	const intervalMs = options.intervalMs ?? PRESENCE_HEARTBEAT_MS;
	const clientId = createClientId();
	let stopped = false;
	let inFlight = false;

	const shouldSend = () => {
		if (stopped || isBlocked()) return false;
		if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
		return document.visibilityState === 'visible' || getIsPlaying();
	};

	const send = async () => {
		if (inFlight || !shouldSend()) return;
		inFlight = true;
		const payload = {
			clientId,
			track: buildPresenceTrack(getTrack(), getIsPlaying())
		};
		try {
			await fetch('/api/presence', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(payload),
				cache: 'no-store',
				keepalive: true
			});
		} catch {
			// Best-effort: the next interval or visibility change retries.
		} finally {
			inFlight = false;
		}
	};

	const onVisibilityChange = () => {
		if (document.visibilityState === 'visible') void send();
	};
	const onOnline = () => void send();
	const onPageShow = () => void send();

	document.addEventListener('visibilitychange', onVisibilityChange);
	window.addEventListener('online', onOnline);
	window.addEventListener('pageshow', onPageShow);
	const timer = window.setInterval(() => void send(), intervalMs);
	void send();

	return {
		notify() {
			void send();
		},
		stop() {
			if (stopped) return;
			stopped = true;
			window.clearInterval(timer);
			document.removeEventListener('visibilitychange', onVisibilityChange);
			window.removeEventListener('online', onOnline);
			window.removeEventListener('pageshow', onPageShow);
		}
	};
}
