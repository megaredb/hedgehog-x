import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Track } from '$lib/entities/audio';
import {
	MEDIA_SESSION_ACTIONS,
	canSeekFromMediaSession,
	clearMediaSession,
	createMediaSessionActionHandlers,
	mediaSessionMetadata,
	mediaSessionPlaybackState,
	mediaSessionPositionState,
	updateMediaSessionPosition,
	type MediaSessionActionTarget
} from './media-session';

function fakeTarget(track: Track | null, currentTime = 50, seekStep = 10) {
	const calls: Array<[string, ...unknown[]]> = [];
	const target: MediaSessionActionTarget = {
		get currentTrack() {
			return track;
		},
		get currentTime() {
			return currentTime;
		},
		get seekStep() {
			return seekStep;
		},
		play: () => calls.push(['play']),
		pause: () => calls.push(['pause']),
		previous: () => calls.push(['previous']),
		next: () => calls.push(['next']),
		seek: (time, interactive) => calls.push(['seek', time, interactive])
	};
	return { target, calls, setTrack: (next: Track | null) => (track = next) };
}

function handlers(target: MediaSessionActionTarget) {
	return new Map(createMediaSessionActionHandlers(target));
}

describe('media session helpers', () => {
	it('describes a finite track position and clamps it to the duration', () => {
		assert.deepEqual(mediaSessionPositionState(30, 100, false, 1.5), {
			duration: 100,
			playbackRate: 1.5,
			position: 30
		});
		assert.equal(mediaSessionPositionState(150, 100, false, 1)?.position, 100);
		assert.equal(mediaSessionPositionState(-5, 100, false, 1)?.position, 0);
	});

	it('returns no position state for live or invalid durations and positions', () => {
		assert.equal(mediaSessionPositionState(1, 100, true, 1), null);
		assert.equal(mediaSessionPositionState(1, 0, false, 1), null);
		assert.equal(mediaSessionPositionState(1, Number.NaN, false, 1), null);
		assert.equal(mediaSessionPositionState(1, Number.POSITIVE_INFINITY, false, 1), null);
		assert.equal(mediaSessionPositionState(Number.NaN, 100, false, 1), null);
		assert.equal(mediaSessionPositionState(1, 100, false, 0)?.playbackRate, 1);
		assert.equal(mediaSessionPositionState(1, 100, false, Number.NaN)?.playbackRate, 1);
		assert.equal(mediaSessionPlaybackState(true), 'playing');
		assert.equal(mediaSessionPlaybackState(false), 'paused');
	});

	it('fills metadata defaults and only adds artwork when it exists', () => {
		assert.deepEqual(mediaSessionMetadata({ url: '/a.mp3' }), {
			title: 'HEDGEHOG.INC',
			artist: 'HEDGEHOG.INC',
			album: '',
			artwork: []
		});
		assert.deepEqual(
			mediaSessionMetadata({
				url: '/a.mp3',
				title: 'Глава 1',
				artist: 'Чтец',
				album: 'Том 1',
				artwork: '/covers/cover.webp'
			}),
			{
				title: 'Глава 1',
				artist: 'Чтец',
				album: 'Том 1',
				artwork: [{ src: '/covers/cover.webp', sizes: '512x512', type: 'image/webp' }]
			}
		);
	});

	it('guards live listeners but lets the host and non-live tracks seek', () => {
		assert.equal(canSeekFromMediaSession(null), true);
		assert.equal(canSeekFromMediaSession(undefined), true);
		assert.equal(canSeekFromMediaSession({ url: '/a' }), true);
		assert.equal(canSeekFromMediaSession({ url: '/a', broadcastLive: true }), false);
		assert.equal(
			canSeekFromMediaSession({ url: '/a', broadcastLive: true, broadcastHost: true }),
			true
		);
	});

	it('registers the same seven actions that cleanup removes', () => {
		const { target } = fakeTarget({ url: '/a' });
		assert.deepEqual(
			createMediaSessionActionHandlers(target).map(([action]) => action),
			MEDIA_SESSION_ACTIONS
		);
		assert.deepEqual(
			[...MEDIA_SESSION_ACTIONS],
			['play', 'pause', 'previoustrack', 'nexttrack', 'seekbackward', 'seekforward', 'seekto']
		);
	});

	it('forwards play, pause, previous and next', () => {
		const { target, calls } = fakeTarget({ url: '/a' });
		const map = handlers(target);
		map.get('play')?.();
		map.get('pause')?.();
		map.get('previoustrack')?.();
		map.get('nexttrack')?.();
		assert.deepEqual(calls, [['play'], ['pause'], ['previous'], ['next']]);
	});

	it('seeks by the store step and passes host flag for live broadcasts', () => {
		const normal = fakeTarget({ url: '/a' }, 50, 10);
		const normalHandlers = handlers(normal.target);
		normalHandlers.get('seekbackward')?.();
		normalHandlers.get('seekforward')?.();
		normalHandlers.get('seekto')?.({ action: 'seekto', seekTime: 12.5 });
		normalHandlers.get('seekto')?.({ action: 'seekto', seekTime: 0 });
		normalHandlers.get('seekto')?.({ action: 'seekto' });
		assert.deepEqual(normal.calls, [
			['seek', 40, false],
			['seek', 60, false],
			['seek', 12.5, false],
			['seek', 0, false]
		]);

		const host = fakeTarget({ url: '/a', broadcastLive: true, broadcastHost: true });
		handlers(host.target).get('seekforward')?.();
		assert.deepEqual(host.calls, [['seek', 60, true]]);

		const listener = fakeTarget({ url: '/a', broadcastLive: true });
		const listenerHandlers = handlers(listener.target);
		listenerHandlers.get('seekbackward')?.();
		listenerHandlers.get('seekforward')?.();
		listenerHandlers.get('seekto')?.({ action: 'seekto', seekTime: 12 });
		assert.deepEqual(listener.calls, []);
	});

	it('no-ops safely without a browser mediaSession', () => {
		assert.doesNotThrow(() => updateMediaSessionPosition(1, 100, false, 1));
		assert.doesNotThrow(() => clearMediaSession());
	});
});
