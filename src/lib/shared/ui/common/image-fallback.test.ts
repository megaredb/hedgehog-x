import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	advanceImageAttempt,
	imageAttemptSucceeded,
	initialImageAttempt
} from '$lib/shared/ui/common/image-fallback';

describe('image-fallback', () => {
	it('starts at the first candidate and is not failed', () => {
		assert.deepEqual(initialImageAttempt(), {
			candidateIndex: 0,
			failed: false,
			handledErrorIndex: -1
		});
	});

	it('moves through the candidates and fails after the last one', () => {
		const first = advanceImageAttempt(initialImageAttempt(), 3);
		assert.deepEqual(first, { candidateIndex: 1, failed: false, handledErrorIndex: 0 });

		const second = advanceImageAttempt(first, 3);
		assert.deepEqual(second, { candidateIndex: 2, failed: false, handledErrorIndex: 1 });

		const last = advanceImageAttempt(second, 3);
		assert.deepEqual(last, { candidateIndex: 2, failed: true, handledErrorIndex: 2 });
	});

	it('fails immediately when there are no candidates', () => {
		assert.deepEqual(advanceImageAttempt(initialImageAttempt(), 0), {
			candidateIndex: 0,
			failed: true,
			handledErrorIndex: 0
		});
	});

	it('dedupes repeated errors once the final candidate has failed', () => {
		const failed = { candidateIndex: 2, failed: true, handledErrorIndex: 2 };
		assert.equal(advanceImageAttempt(failed, 3), failed);
	});

	it('clears a failed flag after a successful load without touching a healthy attempt', () => {
		const failed = { candidateIndex: 2, failed: true, handledErrorIndex: 2 };
		assert.deepEqual(imageAttemptSucceeded(failed), {
			candidateIndex: 2,
			failed: false,
			handledErrorIndex: 2
		});

		const healthy = initialImageAttempt();
		assert.equal(imageAttemptSucceeded(healthy), healthy);
	});
});
