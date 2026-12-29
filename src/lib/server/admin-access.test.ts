import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAdminApiSurface, isAdminSurface, requireAdminLayout } from '$lib/server/admin-access';

function localsWithRole(role?: 'user' | 'admin' | 'author') {
	return { user: role ? { id: 'u1', role } : undefined } as unknown as App.Locals;
}

test('all admin pages and admin APIs are treated as the hidden admin surface', () => {
	for (const pathname of ['/admin', '/admin/users', '/api/admin', '/api/admin/r2/files']) {
		assert.equal(isAdminSurface(pathname), true, pathname);
	}
	for (const pathname of [
		'/',
		'/administrator',
		'/api/admin-stat',
		'/api/books',
		'/api/user/sync'
	]) {
		assert.equal(isAdminSurface(pathname), false, pathname);
	}
});

test('only /api/admin/** uses the hook-level JSON 404 gate', () => {
	for (const pathname of ['/api/admin', '/api/admin/r2/files']) {
		assert.equal(isAdminApiSurface(pathname), true, pathname);
	}
	for (const pathname of ['/admin', '/admin/users', '/api/admin-stat', '/api/books']) {
		assert.equal(isAdminApiSurface(pathname), false, pathname);
	}
});

test('guest gets 404 from the admin layout guard', () => {
	assert.throws(
		() => requireAdminLayout(localsWithRole()),
		(error: unknown) => (error as { status?: number }).status === 404
	);
});

test('regular user gets 404 and never admin capabilities', () => {
	assert.throws(
		() => requireAdminLayout(localsWithRole('user')),
		(error: unknown) => (error as { status?: number }).status === 404
	);
});

test('admin and author get the same capabilities from the layout guard', () => {
	for (const role of ['admin', 'author'] as const) {
		const result = requireAdminLayout(localsWithRole(role));
		assert.equal(result.user.id, 'u1');
		assert.deepEqual(result.capabilities, { admin: true, fullAdmin: true });
	}
});
