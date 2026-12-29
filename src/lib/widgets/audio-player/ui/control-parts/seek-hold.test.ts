import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	SEEK_HOLD_CLICK_GUARD_MS,
	SEEK_HOLD_DELAY_MS,
	SEEK_HOLD_PLAYBACK_RATE,
	SEEK_HOLD_RELEASE_CLICK_GUARD_MS,
	createSeekHold
} from './seek-hold';

interface FakeState {
	canEngage: boolean;
	playing: boolean;
	rate: number;
}

function setup(overrides: Partial<FakeState> = {}) {
	const state: FakeState = { canEngage: true, playing: false, rate: 1, ...overrides };
	let now = 1000;
	let timers: { at: number; callback: () => void; cancelled: boolean }[] = [];
	const calls: string[] = [];
	const host = {
		canEngage: () => state.canEngage,
		now: () => now,
		schedule: (callback: () => void, delayMs: number) => {
			const timer = { at: now + delayMs, callback, cancelled: false };
			timers.push(timer);
			return timer;
		},
		cancel: (handle: unknown) => {
			(handle as { cancelled: boolean }).cancelled = true;
		},
		getPlaybackRate: () => state.rate,
		setPlaybackRate: (rate: number) => {
			state.rate = rate;
			calls.push(`rate:${rate}`);
		},
		isPlaying: () => state.playing,
		play: () => {
			state.playing = true;
			calls.push('play');
		},
		pause: () => {
			state.playing = false;
			calls.push('pause');
		}
	};
	const controller = createSeekHold(host);
	const advance = (ms: number) => {
		const target = now + ms;
		for (;;) {
			const due = timers
				.filter((timer) => !timer.cancelled && timer.at <= target)
				.sort((a, b) => a.at - b.at)[0];
			if (!due) break;
			timers = timers.filter((timer) => timer !== due);
			now = due.at;
			due.callback();
		}
		now = target;
	};
	return { state, controller, advance, calls };
}

describe('fast-forward hold state machine', () => {
	it('starts 2x only after the hold delay and auto-plays a paused track', () => {
		const fake = setup();
		fake.controller.pointerDown();
		fake.advance(SEEK_HOLD_DELAY_MS - 1);
		assert.equal(fake.state.rate, 1);
		assert.equal(fake.state.playing, false);
		fake.advance(1);
		assert.equal(fake.state.rate, SEEK_HOLD_PLAYBACK_RATE);
		assert.equal(fake.state.playing, true);
		assert.equal(fake.controller.isClickIgnored(), true);

		fake.controller.release();
		assert.equal(fake.state.rate, 1);
		assert.equal(fake.state.playing, false);
		assert.equal(fake.controller.isClickIgnored(), true);
		fake.advance(SEEK_HOLD_RELEASE_CLICK_GUARD_MS - 1);
		assert.equal(fake.controller.isClickIgnored(), true);
		fake.advance(1);
		assert.equal(fake.controller.isClickIgnored(), false);
		assert.deepEqual(fake.calls, ['rate:2', 'play', 'rate:1', 'pause']);
	});

	it('restores the previous rate without pausing a track that was already playing', () => {
		const fake = setup({ playing: true, rate: 1.5 });
		fake.controller.pointerDown();
		fake.advance(SEEK_HOLD_DELAY_MS);
		assert.equal(fake.state.rate, SEEK_HOLD_PLAYBACK_RATE);
		assert.equal(fake.state.playing, true);
		fake.controller.release();
		assert.equal(fake.state.rate, 1.5);
		assert.equal(fake.state.playing, true);
		assert.deepEqual(fake.calls, ['rate:2', 'rate:1.5']);
	});

	it('leaves everything untouched when released before the delay', () => {
		const fake = setup();
		fake.controller.pointerDown();
		fake.advance(100);
		fake.controller.release();
		fake.advance(SEEK_HOLD_DELAY_MS + SEEK_HOLD_CLICK_GUARD_MS);
		assert.equal(fake.state.rate, 1);
		assert.equal(fake.state.playing, false);
		assert.equal(fake.controller.isClickIgnored(), false);
		assert.deepEqual(fake.calls, []);
	});

	it('does not engage when the host stops being eligible before the timer fires', () => {
		const fake = setup();
		fake.controller.pointerDown();
		fake.state.canEngage = false;
		fake.advance(SEEK_HOLD_DELAY_MS);
		assert.equal(fake.state.rate, 1);
		assert.equal(fake.state.playing, false);
		assert.equal(fake.controller.isClickIgnored(), false);
		fake.state.canEngage = true;
		fake.advance(SEEK_HOLD_DELAY_MS);
		assert.equal(fake.state.rate, 1);

		const blocked = setup({ canEngage: false });
		blocked.controller.pointerDown();
		blocked.advance(SEEK_HOLD_DELAY_MS);
		assert.equal(blocked.state.rate, 1);
		assert.deepEqual(blocked.calls, []);
	});

	it('ignores repeated pointer-down while a hold is pending', () => {
		const fake = setup();
		fake.controller.pointerDown();
		fake.controller.pointerDown();
		fake.advance(SEEK_HOLD_DELAY_MS);
		assert.deepEqual(fake.calls, ['rate:2', 'play']);
		fake.controller.release();
		assert.deepEqual(fake.calls, ['rate:2', 'play', 'rate:1', 'pause']);
	});

	it('dispose cancels a pending hold and restores an engaged one', () => {
		const pending = setup();
		pending.controller.pointerDown();
		pending.controller.dispose();
		pending.advance(SEEK_HOLD_DELAY_MS);
		assert.deepEqual(pending.calls, []);

		const engaged = setup();
		engaged.controller.pointerDown();
		engaged.advance(SEEK_HOLD_DELAY_MS);
		assert.equal(engaged.state.playing, true);
		engaged.controller.dispose();
		assert.equal(engaged.state.rate, 1);
		assert.equal(engaged.state.playing, false);
	});
});
