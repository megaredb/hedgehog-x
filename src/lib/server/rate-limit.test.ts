import test from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter } from './rate-limit';

test('rate limiter allows up to limit and refills after window', () => {
	const limiter = createRateLimiter(2, 1000);
	assert.equal(limiter.allow('user', 0), true);
	assert.equal(limiter.allow('user', 1), true);
	assert.equal(limiter.allow('user', 2), false);
	assert.equal(limiter.allow('user', 1001), true);
	assert.equal(limiter.allow('other', 1001), true);
});
