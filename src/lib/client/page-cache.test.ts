import test from 'node:test';
import assert from 'node:assert/strict';
import {
	AUTH_PAGE_CACHE,
	PUBLIC_PAGE_CACHE,
	isAuthPage,
	isNavigationCacheable,
	isProtectedAuthPage,
	pageCacheName,
	canServePageFromCache
} from './page-cache';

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
