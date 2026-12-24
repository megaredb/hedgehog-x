import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '$lib/shared/constants';
import {
	ERROR_RETRY_DELAY,
	MAX_ERROR_RETRIES,
	describeAudioError,
	formatAudioErrorMessage,
	retryDelayMs,
	shouldRetryAudioError
} from './audio-error';

describe('audio error helpers', () => {
	it('maps MediaError codes to the same copy as the provider', () => {
		assert.deepEqual(describeAudioError(1), {
			message: strings.player.audioErrorCancelled,
			recoverable: true
		});
		assert.deepEqual(describeAudioError(2), {
			message: strings.player.audioErrorNetwork,
			recoverable: true
		});
		assert.deepEqual(describeAudioError(3), {
			message: strings.player.audioErrorDecode,
			recoverable: false
		});
		assert.deepEqual(describeAudioError(4), {
			message: strings.player.audioErrorUnsupported,
			recoverable: true
		});
		assert.deepEqual(describeAudioError(9), {
			message: strings.player.audioErrorUnknown(9),
			recoverable: true
		});
	});

	it('uses an ErrorEvent message only when there is no MediaError code', () => {
		assert.deepEqual(describeAudioError(null, 'boom'), { message: 'boom', recoverable: true });
		assert.deepEqual(describeAudioError(null, ''), { message: '', recoverable: true });
		// A code always wins over the event text, as in handleError.
		assert.deepEqual(describeAudioError(2, 'boom'), {
			message: strings.player.audioErrorNetwork,
			recoverable: true
		});
		assert.deepEqual(describeAudioError(undefined), {
			message: 'Unknown audio error',
			recoverable: false
		});
	});

	it('stops automatic retries after MAX_ERROR_RETRIES', () => {
		assert.equal(MAX_ERROR_RETRIES, 3);
		assert.equal(shouldRetryAudioError(true, 0), true);
		assert.equal(shouldRetryAudioError(true, 2), true);
		assert.equal(shouldRetryAudioError(true, 3), false);
		assert.equal(shouldRetryAudioError(false, 0), false);
	});

	it('uses exponential backoff starting at one second', () => {
		assert.equal(ERROR_RETRY_DELAY, 1000);
		assert.equal(retryDelayMs(1), 1000);
		assert.equal(retryDelayMs(2), 2000);
		assert.equal(retryDelayMs(3), 4000);
	});

	it('adds the attempts prefix only after exhausted recoverable retries', () => {
		assert.equal(
			formatAudioErrorMessage(true, 3, 'x'),
			strings.player.audioErrorAfterAttempts(3, 'x')
		);
		assert.equal(formatAudioErrorMessage(true, 2, 'x'), 'x');
		assert.equal(formatAudioErrorMessage(false, 3, 'x'), 'x');
	});
});
