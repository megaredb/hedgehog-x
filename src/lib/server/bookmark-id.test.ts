import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveBookmarkId } from './bookmark-id';

test('keeps own bookmark id', () => {
	assert.equal(resolveBookmarkId('own', new Set(['own'])), 'own');
});

test('reassigns a foreign bookmark id', () => {
	const next = resolveBookmarkId('foreign', new Set(['own']));
	assert.notEqual(next, 'foreign');
	assert.match(next, /^[0-9a-f-]{36}$/);
});
