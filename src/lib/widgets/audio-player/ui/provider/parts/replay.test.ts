import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Track } from '$lib/entities/audio';
import type { BroadcastReplayTrackMeta } from '$lib/entities/broadcast';
import {
	REPLAY_GAP_EPSILON_SECONDS,
	REPLAY_GAP_TICK_MS,
	createReplayGapState,
	dispatchReplaySegmentEnded,
	nextReplayPlaybackRate,
	nextReplayProgramSeconds,
	nextReplayQueueTrack,
	replayCompletedProgramSeconds,
	replayGapRemaining,
	replayGapSeconds,
	replaySegmentEndedDetail,
	shouldWaitReplayGap
} from './replay';

function meta(overrides: Partial<BroadcastReplayTrackMeta> = {}): BroadcastReplayTrackMeta {
	return {
		segmentId: 'seg-1',
		programStartSeconds: 10,
		programEndSeconds: 20,
		audioStartSeconds: 0,
		audioEndSeconds: 10,
		programDurationSeconds: 100,
		playbackRate: 1,
		...overrides
	};
}

function track(id: string): Track {
	return { id, url: `/${id}.mp3` };
}

describe('replay queue and gap helpers', () => {
	it('returns null for empty or malformed replay queues', () => {
		assert.equal(nextReplayQueueTrack(undefined), null);
		assert.equal(nextReplayQueueTrack(null), null);
		assert.equal(nextReplayQueueTrack({}), null);
		assert.equal(nextReplayQueueTrack([]), null);
	});

	it('carries the rest of the replay queue on the next segment', () => {
		const a = track('a');
		const b = track('b');
		const c = track('c');
		const queue = [a, b, c];
		const next = nextReplayQueueTrack(queue);
		assert.deepEqual(next, { ...a, broadcastReplayQueue: [b, c] });
		assert.equal(queue.length, 3);
		assert.equal('broadcastReplayQueue' in a, false);
		assert.equal(nextReplayQueueTrack([a]), a);
	});

	it('replaces a stale attached queue with the remaining slice', () => {
		const a: Track = { ...track('a'), broadcastReplayQueue: [track('stale')] };
		const b = track('b');
		assert.deepEqual(nextReplayQueueTrack([a, b]), { ...a, broadcastReplayQueue: [b] });
	});

	it('computes only positive gaps between consecutive segments', () => {
		assert.equal(replayGapSeconds(meta(), meta({ programStartSeconds: 25 })), 5);
		assert.equal(replayGapSeconds(meta(), meta({ programStartSeconds: 5 })), 0);
		assert.equal(replayGapSeconds(meta(), meta({ programStartSeconds: 20 })), 0);
		assert.equal(replayGapSeconds(meta(), null), 0);
	});

	it('waits only for a real gap when pauses are not skipped', () => {
		assert.equal(REPLAY_GAP_EPSILON_SECONDS, 0.001);
		assert.equal(shouldWaitReplayGap(0.001, false), false);
		assert.equal(shouldWaitReplayGap(0.002, false), true);
		assert.equal(shouldWaitReplayGap(0.002, true), false);
		assert.equal(shouldWaitReplayGap(0, false), false);
	});

	it('builds the gap state from the ended segment', () => {
		const ended = { ...track('chapter'), broadcastId: 'b-1' };
		assert.deepEqual(createReplayGapState(ended, meta({ programEndSeconds: 40 }), 12.5), {
			broadcastId: 'b-1',
			programStartSeconds: 40,
			programEndSeconds: 52.5,
			remainingSeconds: 12.5
		});
	});

	it('counts the gap down by elapsed time and never below zero', () => {
		assert.equal(replayGapRemaining(10, 1000, 2500), 8.5);
		assert.equal(replayGapRemaining(10, 1000, 1000), 10);
		assert.equal(replayGapRemaining(1, 1000, 5000), 0);
		assert.equal(replayGapRemaining(10, 2000, 1000), 11);
		assert.equal(REPLAY_GAP_TICK_MS, 100);
	});

	it('chooses next program time and playback rate with an ended-meta fallback', () => {
		assert.equal(nextReplayProgramSeconds(meta({ programStartSeconds: 55 }), meta()), 55);
		assert.equal(nextReplayProgramSeconds(null, meta({ programEndSeconds: 20 })), 20);
		assert.equal(nextReplayPlaybackRate(meta({ playbackRate: 0.5 }), meta()), 0.5);
		assert.equal(nextReplayPlaybackRate(null, meta({ playbackRate: 1.5 })), 1.5);
		assert.equal(nextReplayPlaybackRate(null, meta({ playbackRate: Number.NaN })), 1);
	});

	it('clamps the completed program time and builds the event detail', () => {
		assert.equal(replayCompletedProgramSeconds(meta({ programDurationSeconds: 120 })), 120);
		assert.equal(replayCompletedProgramSeconds(meta({ programDurationSeconds: -1 })), 0);
		assert.deepEqual(replaySegmentEndedDetail('b-1', true, 120), {
			broadcastId: 'b-1',
			completed: true,
			programTimeSeconds: 120
		});
	});

	it('dispatches nothing without a window', () => {
		assert.doesNotThrow(() => dispatchReplaySegmentEnded('b-1', false, 10));
	});
});
