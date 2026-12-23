import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchesBearerToken } from '$lib/server/bearer-token';

test('matchesBearerToken compares the full Bearer header', () => {
	assert.equal(matchesBearerToken('Bearer secret-token', 'secret-token'), true);
	assert.equal(matchesBearerToken('Bearer wrong-token', 'secret-token'), false);
	assert.equal(matchesBearerToken('secret-token', 'secret-token'), false);
	assert.equal(matchesBearerToken('Bearer secret-token-extra', 'secret-token'), false);
	assert.equal(matchesBearerToken('', 'secret-token'), false);
	assert.equal(matchesBearerToken(null, 'secret-token'), false);
});
