import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nonNetworkErrorMessage } from '$lib/shared/lib/errors';

test('nonNetworkErrorMessage keeps an explicit trimmed error message', () => {
	assert.equal(
		nonNetworkErrorMessage(new Error('  Сервер вернул 500  '), 'fallback'),
		'Сервер вернул 500'
	);
});

test('nonNetworkErrorMessage falls back for empty and generic network failures', () => {
	for (const message of [
		'Failed to fetch',
		'NetworkError when attempting to fetch resource.',
		'Network request failed',
		'Load failed'
	]) {
		assert.equal(nonNetworkErrorMessage(new Error(message), 'fallback'), 'fallback');
	}
	assert.equal(nonNetworkErrorMessage(new Error('   '), 'fallback'), 'fallback');
	assert.equal(nonNetworkErrorMessage('plain string', 'fallback'), 'fallback');
	assert.equal(nonNetworkErrorMessage(null, 'fallback'), 'fallback');
});
