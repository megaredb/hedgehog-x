import test from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter } from '$lib/server/rate-limit';

test('rate limiter allows up to limit and refills after window', () => {
	const limiter = createRateLimiter(2, 1000);
	assert.equal(limiter.allow('user', 0), true);
	assert.equal(limiter.allow('user', 1), true);
	assert.equal(limiter.allow('user', 2), false);
	assert.equal(limiter.allow('user', 1001), true);
	assert.equal(limiter.allow('other', 1001), true);
});

test('rate limiter reports remaining tokens without consuming them', () => {
	const limiter = createRateLimiter(3, 1000);
	assert.equal(limiter.remaining('ip', 0), 3);
	assert.equal(limiter.allow('ip', 1), true);
	assert.equal(limiter.remaining('ip', 1), 2);
	assert.equal(limiter.remaining('ip', 1), 2);
	assert.equal(limiter.allow('ip', 2), true);
	assert.equal(limiter.allow('ip', 3), true);
	assert.equal(limiter.remaining('ip', 3), 0);
	assert.equal(limiter.allow('ip', 4), false);
	assert.equal(limiter.remaining('ip', 1001), 3);
});

test('sliding window limiter expires individual timestamps and caps entries', () => {
	const limiter = createRateLimiter(2, 1000, { mode: 'sliding', maxEntries: 2 });
	assert.equal(limiter.allow('u1', 0), true);
	assert.equal(limiter.allow('u1', 500), true);
	assert.equal(limiter.allow('u1', 900), false);
	assert.equal(limiter.allow('u1', 1001), true);
	assert.equal(limiter.remaining('u1', 1001), 0);

	// Evicts oldest key when exceeding maxEntries.
	assert.equal(limiter.allow('u2', 1002), true);
	assert.equal(limiter.allow('u3', 1003), true);
	assert.equal(limiter.remaining('u1', 1003), 2);
});
