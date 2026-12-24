import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	AUTO_ADVANCE_PRELOAD_LEAD_SECONDS,
	AUTO_ADVANCE_SHORT_TRACK_SECONDS,
	matchesPreparedNext,
	shouldAutoAdvance,
	shouldPrepareNextForAutoAdvance,
	shouldRestartForRepeat,
	trackRemainingSeconds
} from './auto-advance';

function candidate(currentTime: number, duration: number) {
	return { autoAdvance: true, broadcastLive: false, currentTime, duration };
}

describe('provider auto-advance decisions', () => {
	it('warms the next track in the last 25 seconds', () => {
		assert.equal(AUTO_ADVANCE_PRELOAD_LEAD_SECONDS, 25);
		assert.equal(shouldPrepareNextForAutoAdvance(candidate(75, 100)), true);
		assert.equal(shouldPrepareNextForAutoAdvance(candidate(74.9, 100)), false);
		assert.equal(shouldPrepareNextForAutoAdvance(candidate(0, 25)), true);
	});

	it('also warms a whole track of 30 seconds or less', () => {
		assert.equal(AUTO_ADVANCE_SHORT_TRACK_SECONDS, 30);
		assert.equal(shouldPrepareNextForAutoAdvance(candidate(0, 30)), true);
		assert.equal(shouldPrepareNextForAutoAdvance(candidate(0, 30.01)), false);
		assert.equal(shouldPrepareNextForAutoAdvance(candidate(0, 100)), false);
	});

	it('never preloads while disabled, live, or without a finite duration', () => {
		assert.equal(
			shouldPrepareNextForAutoAdvance({ ...candidate(99, 100), autoAdvance: false }),
			false
		);
		assert.equal(
			shouldPrepareNextForAutoAdvance({ ...candidate(99, 100), broadcastLive: true }),
			false
		);
		assert.equal(shouldPrepareNextForAutoAdvance(candidate(0, Number.NaN)), false);
		assert.equal(shouldPrepareNextForAutoAdvance(candidate(0, Number.POSITIVE_INFINITY)), false);
		assert.equal(shouldPrepareNextForAutoAdvance(candidate(0, 0)), false);
	});

	it('remaining time is Infinity when duration is unknown', () => {
		assert.equal(trackRemainingSeconds(10, 100), 90);
		assert.equal(trackRemainingSeconds(10, 0), Infinity);
		assert.equal(trackRemainingSeconds(10, Number.NaN), Infinity);
	});

	it('restarts for repeat-one or a single-track auto-advance queue', () => {
		assert.equal(
			shouldRestartForRepeat({
				repeatMode: 'one',
				autoAdvance: false,
				nextIndex: -1,
				currentQueueIndex: 0
			}),
			true
		);
		assert.equal(
			shouldRestartForRepeat({
				repeatMode: 'none',
				autoAdvance: true,
				nextIndex: 0,
				currentQueueIndex: 0
			}),
			true
		);
		assert.equal(
			shouldRestartForRepeat({
				repeatMode: 'none',
				autoAdvance: true,
				nextIndex: 0,
				currentQueueIndex: 1
			}),
			false
		);
		assert.equal(
			shouldRestartForRepeat({
				repeatMode: 'all',
				autoAdvance: false,
				nextIndex: 0,
				currentQueueIndex: 0
			}),
			false
		);
		assert.equal(
			shouldRestartForRepeat({
				repeatMode: 'none',
				autoAdvance: true,
				nextIndex: -1,
				currentQueueIndex: -1
			}),
			false
		);
	});

	it('advances only when enabled and a different queue index exists', () => {
		assert.equal(shouldAutoAdvance(true, 2), true);
		assert.equal(shouldAutoAdvance(true, 0), true);
		assert.equal(shouldAutoAdvance(true, -1), false);
		assert.equal(shouldAutoAdvance(false, 2), false);
	});

	it('adopts a prepared next track only for the same key and queue index', () => {
		const prepared = { forTrackKey: 'chapter-1::default::', queueIndex: 2 };
		assert.equal(matchesPreparedNext(prepared, 'chapter-1::default::', 2), true);
		assert.equal(matchesPreparedNext(prepared, 'chapter-1::default::', 3), false);
		assert.equal(matchesPreparedNext(prepared, 'chapter-2::default::', 2), false);
		assert.equal(matchesPreparedNext(null, 'chapter-1::default::', 2), false);
	});
});
