import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveBookmarkId } from '$lib/server/bookmark-id';

test('preserves new client bookmark id when there is no conflict', () => {
	assert.equal(
		resolveBookmarkId('new-client-uuid', new Set(['taken-by-other'])),
		'new-client-uuid'
	);
});

test('reassigns a colliding bookmark id owned by another user', () => {
	const next = resolveBookmarkId('foreign', new Set(['foreign']));
	assert.notEqual(next, 'foreign');
	assert.match(next, /^[0-9a-f-]{36}$/);
});
