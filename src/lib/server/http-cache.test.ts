import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CACHE_CONTROL, cacheHeaders } from '$lib/server/http-cache';

describe('cacheHeaders', () => {
	it('uses the private, no-store policy for auth-scoped responses', () => {
		assert.deepEqual(cacheHeaders('privateNoStore'), {
			'Cache-Control': 'private, no-store'
		});
	});

	it('keeps extra headers such as Retry-After alongside the policy', () => {
		assert.deepEqual(cacheHeaders('privateNoStore', { 'Retry-After': '60' }), {
			'Cache-Control': 'private, no-store',
			'Retry-After': '60'
		});
	});

	it('exposes the canonical public policies', () => {
		assert.equal(CACHE_CONTROL.publicRevalidate, 'public, max-age=0, must-revalidate');
		assert.equal(CACHE_CONTROL.publicShort, 'public, max-age=5, stale-while-revalidate=30');
		assert.equal(cacheHeaders('publicShort')['Cache-Control'], CACHE_CONTROL.publicShort);
	});
});
