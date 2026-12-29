import test from 'node:test';
import assert from 'node:assert/strict';
import {
	SYNC_COOLDOWN_BASE_MS,
	SYNC_COOLDOWN_MAX_MS,
	syncCooldownMs
} from '$lib/features/services/syncBackoff';

test('sync failures use exponential backoff and a cap', () => {
	assert.equal(syncCooldownMs(0), 0);
	assert.equal(syncCooldownMs(1), SYNC_COOLDOWN_BASE_MS);
	assert.equal(syncCooldownMs(2), SYNC_COOLDOWN_BASE_MS * 2);
	assert.equal(syncCooldownMs(3), SYNC_COOLDOWN_BASE_MS * 4);
	assert.equal(syncCooldownMs(99), SYNC_COOLDOWN_MAX_MS);
	assert.equal(syncCooldownMs(-1), 0);
});
