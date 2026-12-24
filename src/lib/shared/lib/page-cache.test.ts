import test from 'node:test';
import assert from 'node:assert/strict';
import {
	AUTH_PAGE_CACHE,
	PUBLIC_PAGE_CACHE,
	isAuthPage,
	isNavigationCacheable,
	isProtectedAuthPage,
	pageCacheName,
	canServePageFromCache,
	dataPathForPage,
	pagePathnameFromDataPath,
	hasUserSearchParams,
	mergeSvelteKitDataPayload,
	patchSvelteKitDataWithRootNode,
	buildRootOnlyDataPayload
} from '$lib/shared/lib/page-cache';

test('classifies protected vs guest-accessible auth pages accurately', () => {
	for (const path of [
		'/bookmarks',
		'/bookmarks/clip-1',
		'/history',
		'/profile',
		'/broadcasts/new'
	]) {
		assert.equal(isAuthPage(path), true, `${path} should be an auth page`);
		assert.equal(isProtectedAuthPage(path), true, `${path} should be protected`);
		assert.equal(pageCacheName(path), AUTH_PAGE_CACHE);
	}

	for (const path of [
		'/settings',
		'/downloads',
		'/subscription',
		'/donors',
		'/broadcasts',
		'/broadcasts/b-1'
	]) {
		assert.equal(isAuthPage(path), true, `${path} should use auth cache`);
		assert.equal(isProtectedAuthPage(path), false, `${path} should allow guest caching`);
		assert.equal(pageCacheName(path), AUTH_PAGE_CACHE);
	}
});

test('cached documents require app-ready except for the settings escape hatch', () => {
	assert.equal(canServePageFromCache('/books', true), true);
	assert.equal(canServePageFromCache('/books', false), false);
	// A cached /settings without traceable app-ready chunks causes the same
	// "missing chunk -> SvelteKit reload" loop as any other document.
	assert.equal(canServePageFromCache('/settings', false), false);
});

test('routes public pages to pages-cache and excludes admin/api/auth/feedback', () => {
	for (const path of ['/', '/books', '/books/book-1', '/community', '/support', '/about']) {
		assert.equal(isAuthPage(path), false);
		assert.equal(isProtectedAuthPage(path), false);
		assert.equal(isNavigationCacheable(path), true);
		assert.equal(pageCacheName(path), PUBLIC_PAGE_CACHE);
	}

	for (const path of ['/admin', '/admin/site', '/api/books', '/auth/login', '/feedback']) {
		assert.equal(isNavigationCacheable(path), false, `${path} must stay uncacheable`);
	}
});

test('maps page paths to SvelteKit __data.json paths and back', () => {
	assert.equal(dataPathForPage('/'), '/__data.json');
	assert.equal(dataPathForPage('/books'), '/books/__data.json');
	assert.equal(dataPathForPage('/books/'), '/books/__data.json');
	assert.equal(dataPathForPage('/books/1?tab=chapters'), '/books/1/__data.json');

	assert.equal(pagePathnameFromDataPath('/__data.json'), '/');
	assert.equal(pagePathnameFromDataPath('/books/__data.json'), '/books');
	assert.equal(pagePathnameFromDataPath('/books/1/v1/__data.json'), '/books/1/v1');
	assert.equal(pagePathnameFromDataPath('/books'), null);
	assert.equal(pagePathnameFromDataPath('/api/books'), null);
});

test('detects user query params while ignoring SvelteKit internal params', () => {
	assert.equal(
		hasUserSearchParams(
			new URL('https://example.com/books/__data.json?x-sveltekit-invalidated=01')
		),
		false
	);
	assert.equal(
		hasUserSearchParams(
			new URL(
				'https://example.com/books/__data.json?x-sveltekit-trailing-slash=1&x-sveltekit-invalidated=11'
			)
		),
		false
	);
	assert.equal(
		hasUserSearchParams(
			new URL('https://example.com/donors/__data.json?period=month&x-sveltekit-invalidated=01')
		),
		true
	);
});

test('merges __data.json payloads without losing previously cached layout nodes or caching redirects', () => {
	const fullPayload = JSON.stringify({
		type: 'data',
		nodes: [
			{ type: 'data', data: [{ userId: 'u1' }] },
			{ type: 'data', data: [{ title: 'Old' }] }
		]
	});
	const partialUpdate = JSON.stringify({
		type: 'data',
		nodes: [{ type: 'skip' }, { type: 'data', data: [{ title: 'Fresh' }] }]
	});

	const merged = mergeSvelteKitDataPayload(fullPayload, partialUpdate);
	assert.ok(merged);
	assert.deepEqual(merged.rootNode, { type: 'data', data: [{ userId: 'u1' }] });
	assert.deepEqual(JSON.parse(merged.merged), {
		type: 'data',
		nodes: [
			{ type: 'data', data: [{ userId: 'u1' }] },
			{ type: 'data', data: [{ title: 'Fresh' }] }
		]
	});

	// Redirect responses must never be cached.
	const redirectPayload = JSON.stringify({ type: 'redirect', location: '/auth/login' });
	assert.equal(mergeSvelteKitDataPayload(fullPayload, redirectPayload), null);
});

test('patches skipped root node and builds root-only payload for offline error pages', () => {
	const rootNode = { type: 'data', data: [{ userId: 'u1' }] };
	const cachedWithSkippedRoot = JSON.stringify({
		type: 'data',
		nodes: [{ type: 'skip' }, { type: 'data', data: [{ page: 'books' }] }]
	});

	// When invalidated does not request root node (e.g. "01"), keep cached payload as-is.
	assert.equal(
		patchSvelteKitDataWithRootNode(cachedWithSkippedRoot, rootNode, false),
		cachedWithSkippedRoot
	);

	// When invalidated requests root node (e.g. "11"), inject cached root node.
	const patched = JSON.parse(patchSvelteKitDataWithRootNode(cachedWithSkippedRoot, rootNode, true));
	assert.deepEqual(patched.nodes[0], rootNode);
	assert.deepEqual(patched.nodes[1], { type: 'data', data: [{ page: 'books' }] });

	// Root-only payload for SvelteKit load_root_error_page (?x-sveltekit-invalidated=1).
	assert.deepEqual(JSON.parse(buildRootOnlyDataPayload(rootNode)), {
		type: 'data',
		nodes: [rootNode]
	});
});
