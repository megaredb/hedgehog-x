import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	shouldClearAuthPageCache,
	shouldClearAudioLocalState
} from '$lib/features/client/session-policy';

describe('session-policy', () => {
	it('clears auth page cache on guest→user login, logout and account switch', () => {
		assert.equal(shouldClearAuthPageCache(null, 'user-a'), true);
		assert.equal(shouldClearAuthPageCache('user-a', null), true);
		assert.equal(shouldClearAuthPageCache('user-a', 'user-b'), true);
	});

	it('keeps auth page cache for an unchanged identity', () => {
		assert.equal(shouldClearAuthPageCache(null, null), false);
		assert.equal(shouldClearAuthPageCache('user-a', 'user-a'), false);
	});

	it('keeps the guest player on login, but clears it on logout and account switch', () => {
		assert.equal(shouldClearAudioLocalState(null, 'user-a'), false);
		assert.equal(shouldClearAudioLocalState('user-a', null), true);
		assert.equal(shouldClearAudioLocalState('user-a', 'user-b'), true);
		assert.equal(shouldClearAudioLocalState(null, null), false);
		assert.equal(shouldClearAudioLocalState('user-a', 'user-a'), false);
	});
});
