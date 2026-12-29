import test from 'node:test';
import assert from 'node:assert/strict';
import type { Track } from '$lib/entities/audio/html-audio';
import { PRESENCE_TITLE_MAX } from '$lib/shared/lib/presence';
import { buildPresenceTrack, presenceTrackKind } from '$lib/features/client/presence-heartbeat';

function track(overrides: Partial<Track> = {}): Track {
	return { url: '/audio.mp3', title: 'Глава', ...overrides };
}

test('presence track kind distinguishes broadcast, clip and chapter', () => {
	assert.equal(presenceTrackKind(track()), 'chapter');
	assert.equal(presenceTrackKind(track({ broadcastId: 'b1' })), 'broadcast');
	assert.equal(presenceTrackKind(track({ broadcastLive: true })), 'broadcast');
	assert.equal(presenceTrackKind(track({ clipStart: 10, clipEnd: 20 })), 'clip');
	assert.equal(presenceTrackKind(track({ clipEnd: 20 })), 'clip');
});

test('builds a full track payload with title, kind and playing state', () => {
	assert.deepEqual(buildPresenceTrack(track({ title: 'Глава 1', clipStart: 5 }), true), {
		title: 'Глава 1',
		kind: 'clip',
		isPlaying: true
	});
	assert.deepEqual(buildPresenceTrack(track({ title: 'Эфир', broadcastTitle: 'Эфир' }), false), {
		title: 'Эфир',
		kind: 'broadcast',
		isPlaying: false
	});
	assert.equal(buildPresenceTrack(null, true), null);
	assert.equal(buildPresenceTrack(track({ title: '   ', album: '' }), true), null);
	assert.equal(
		buildPresenceTrack(track({ title: 'я'.repeat(PRESENCE_TITLE_MAX + 20) }), true)?.title.length,
		PRESENCE_TITLE_MAX
	);
});
