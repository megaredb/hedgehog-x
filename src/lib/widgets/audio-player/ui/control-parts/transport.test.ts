import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	fastForwardTarget,
	isFastForwardDisabled,
	isRewindDisabled,
	isSkipForwardDisabled,
	playButtonModel,
	resolveSeekStep,
	rewindTarget,
	seekButtonLabel
} from './transport';

const seek = { hasTrack: true, isLive: false, currentTime: 100, duration: 600 };

describe('audio player transport helpers', () => {
	it('uses the configured seek step and falls back to 10 seconds', () => {
		assert.equal(resolveSeekStep(30), 30);
		assert.equal(resolveSeekStep(0), 10);
		assert.equal(rewindTarget(100, 10), 90);
		assert.equal(rewindTarget(5, 10), 0);
		assert.equal(rewindTarget(100, 0), 90);
		assert.equal(rewindTarget(100, 30), 70);
		assert.equal(fastForwardTarget(100, 600, 10), 110);
		assert.equal(fastForwardTarget(595, 600, 10), 600);
		assert.equal(fastForwardTarget(600, 600, 10), 600);
		assert.equal(fastForwardTarget(100, 600, 0), 110);
	});

	it('disables rewind at the start, without a track and in a live stream', () => {
		assert.equal(isRewindDisabled({ ...seek, hasTrack: false }), true);
		assert.equal(isRewindDisabled({ ...seek, currentTime: 0 }), true);
		assert.equal(isRewindDisabled({ ...seek, isLive: true }), true);
		assert.equal(isRewindDisabled(seek), false);
	});

	it('disables fast-forward at the end, without a track and in a live stream', () => {
		assert.equal(isFastForwardDisabled({ ...seek, hasTrack: false }), true);
		assert.equal(isFastForwardDisabled({ ...seek, isLive: true }), true);
		assert.equal(isFastForwardDisabled({ ...seek, currentTime: 600 }), true);
		assert.equal(isFastForwardDisabled({ ...seek, currentTime: 599.5 }), false);
		assert.equal(isFastForwardDisabled({ ...seek, duration: 0 }), false);
		assert.equal(isFastForwardDisabled(seek), false);
	});

	it('labels seek buttons and flags the live-stream state', () => {
		assert.equal(seekButtonLabel('rewind', false), 'Перемотать назад');
		assert.equal(seekButtonLabel('fast-forward', false), 'Перемотать вперёд');
		assert.equal(seekButtonLabel('rewind', true), 'Недоступно для прямого эфира');
		assert.equal(seekButtonLabel('fast-forward', true), 'Недоступно для прямого эфира');
	});

	it('derives the play button label, spinner and disabled state', () => {
		assert.deepEqual(
			playButtonModel({ hasTrack: false, isPlaying: false, isLoading: false, isBuffering: false }),
			{
				disabled: true,
				showSpinner: false,
				label: 'Воспроизвести'
			}
		);
		assert.deepEqual(
			playButtonModel({ hasTrack: true, isPlaying: true, isLoading: false, isBuffering: false }),
			{
				disabled: false,
				showSpinner: false,
				label: 'Пауза'
			}
		);
		assert.deepEqual(
			playButtonModel({ hasTrack: true, isPlaying: false, isLoading: true, isBuffering: false }),
			{
				disabled: false,
				showSpinner: true,
				label: 'Загрузка…'
			}
		);
		assert.equal(
			playButtonModel({ hasTrack: true, isPlaying: true, isLoading: false, isBuffering: true })
				.showSpinner,
			true
		);
	});

	it('disables skip-forward on the last queue item unless repeat-all is on', () => {
		const last = { hasTrack: true, queueIndex: 2, queueLength: 3, repeatMode: 'none' };
		assert.equal(isSkipForwardDisabled(last), true);
		assert.equal(isSkipForwardDisabled({ ...last, repeatMode: 'all' }), false);
		assert.equal(isSkipForwardDisabled({ ...last, repeatMode: 'one' }), true);
		assert.equal(isSkipForwardDisabled({ ...last, queueIndex: 1 }), false);
		assert.equal(isSkipForwardDisabled({ ...last, hasTrack: false }), true);
		assert.equal(
			isSkipForwardDisabled({ hasTrack: true, queueIndex: -1, queueLength: 0, repeatMode: 'all' }),
			false
		);
	});
});
