import type { Track } from '$lib/entities/audio';
import { resolveMediaUrl } from '$lib/shared/lib/utils';
import { strings } from '$lib/shared/constants';

export const MEDIA_SESSION_ACTIONS = [
	'play',
	'pause',
	'previoustrack',
	'nexttrack',
	'seekbackward',
	'seekforward',
	'seekto'
] as const;

export interface MediaSessionMetadata {
	title: string;
	artist: string;
	album: string;
	artwork: { src: string; sizes: string; type: string }[];
}

export function mediaSessionMetadata(track: Track): MediaSessionMetadata {
	const artwork = track.artwork
		? [{ src: resolveMediaUrl(track.artwork), sizes: '512x512', type: 'image/webp' }]
		: [];
	return {
		title: track.title || strings.common.appName,
		artist: track.artist || 'HEDGEHOG.INC',
		album: track.album || '',
		artwork
	};
}

export interface MediaSessionPositionState {
	duration: number;
	playbackRate: number;
	position: number;
}

/** Позиция MediaSession для конечного трека; null — для live/неизвестной длительности. */
export function mediaSessionPositionState(
	currentTime: number,
	duration: number,
	isLive: boolean,
	playbackRate: number
): MediaSessionPositionState | null {
	if (isLive || !Number.isFinite(duration) || duration <= 0) return null;
	const position = Math.max(0, Math.min(currentTime, duration));
	if (!Number.isFinite(position)) return null;
	return { duration, playbackRate: playbackRate || 1, position };
}

export function mediaSessionPlaybackState(isPlaying: boolean): 'playing' | 'paused' {
	return isPlaying ? 'playing' : 'paused';
}

export function updateMediaSessionPosition(
	currentTime: number,
	duration: number,
	isLive: boolean,
	playbackRate: number
): void {
	if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
	if (typeof navigator.mediaSession.setPositionState !== 'function') return;
	const state = mediaSessionPositionState(currentTime, duration, isLive, playbackRate);
	if (!state) return;
	try {
		navigator.mediaSession.setPositionState(state);
	} catch {
		/* ignore unsupported platform state */
	}
}

export function clearMediaSession(): void {
	if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
	try {
		navigator.mediaSession.metadata = null;
		navigator.mediaSession.playbackState = 'none';
		navigator.mediaSession.setPositionState?.();
	} catch {
		/* Older WebKit has no position state reset support. */
	}
}

export interface MediaSessionActionTarget {
	get currentTrack(): Track | null;
	get currentTime(): number;
	get seekStep(): number;
	play(): unknown;
	pause(): unknown;
	previous(): unknown;
	next(): unknown;
	seek(time: number, isInteractive?: boolean): unknown;
}

/** Live listeners of a host may only be seeked by the host. */
export function canSeekFromMediaSession(track: Track | null | undefined): boolean {
	return !(track?.broadcastLive && !track.broadcastHost);
}

/** MediaSession action handlers; pointer-free so tests can drive a fake store. */
export function createMediaSessionActionHandlers(
	target: MediaSessionActionTarget
): Array<[MediaSessionAction, (details?: MediaSessionActionDetails) => void]> {
	const seekTo = (time: number) => {
		if (!canSeekFromMediaSession(target.currentTrack)) return;
		target.seek(time, Boolean(target.currentTrack?.broadcastHost));
	};
	return [
		['play', () => target.play()],
		['pause', () => target.pause()],
		['previoustrack', () => target.previous()],
		['nexttrack', () => target.next()],
		['seekbackward', () => seekTo(target.currentTime - target.seekStep)],
		['seekforward', () => seekTo(target.currentTime + target.seekStep)],
		[
			'seekto',
			(details) => {
				if (details?.seekTime != null) seekTo(details.seekTime);
			}
		]
	];
}
