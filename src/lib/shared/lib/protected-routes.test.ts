import test from 'node:test';
import assert from 'node:assert/strict';
import { authRedirectHref, isProtectedRoute, isServerProtectedRoute } from './protected-routes';

test('protected routes require auth while history is public', () => {
	for (const path of [
		'/notifications',
		'/notifications/',
		'/profile',
		'/profile/',
		'/profile/moments',
		'/broadcasts/new',
		'/broadcasts/new/'
	]) {
		assert.equal(isProtectedRoute(path), true, path);
	}
	for (const path of ['/', '/history', '/auth', '/admin', '/bookmarks', '/profile-settings']) {
		assert.equal(isProtectedRoute(path), false, path);
	}
});

test('auth redirect keeps the complete protected target', () => {
	assert.equal(
		authRedirectHref('/profile?tab=accounts#top'),
		'/auth?from=%2Fprofile%3Ftab%3Daccounts%23top'
	);
});

test('profile direct fallback stays client-applied while nested routes are server-guarded', () => {
	assert.equal(isServerProtectedRoute('/profile'), false);
	assert.equal(isServerProtectedRoute('/profile/moments'), true);
	assert.equal(isServerProtectedRoute('/notifications'), true);
	assert.equal(isServerProtectedRoute('/broadcasts/new'), true);
	assert.equal(isServerProtectedRoute('/history'), false);
});
