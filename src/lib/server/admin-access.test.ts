import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adminAuthPath, requireAdminLayout } from '$lib/server/admin-access';

function localsWithRole(role?: 'user' | 'admin' | 'author') {
	return { user: role ? { id: 'u1', role } : undefined } as unknown as App.Locals;
}

test('adminAuthPath keeps the requested pathname and search', () => {
	const url = new URL('https://hedgehog.test/admin/users?role=admin&page=2');
	assert.equal(
		adminAuthPath(url),
		'/auth?from=' + encodeURIComponent('/admin/users?role=admin&page=2')
	);
});

test('guest is redirected to auth with the requested admin URL', () => {
	const url = new URL('https://hedgehog.test/admin/analytics?range=30');
	assert.throws(
		() => requireAdminLayout(localsWithRole(), url),
		(error: unknown) => {
			const redirectError = error as { status?: number; location?: string };
			return (
				redirectError.status === 303 &&
				redirectError.location === '/auth?from=' + encodeURIComponent('/admin/analytics?range=30')
			);
		}
	);
});

test('user gets 403 and never admin capabilities', () => {
	const url = new URL('https://hedgehog.test/admin');
	assert.throws(
		() => requireAdminLayout(localsWithRole('user'), url),
		(error: unknown) => (error as { status?: number }).status === 403
	);
});

test('admin and author get the same capabilities from the layout guard', () => {
	const url = new URL('https://hedgehog.test/admin');
	for (const role of ['admin', 'author'] as const) {
		const result = requireAdminLayout(localsWithRole(role), url);
		assert.equal(result.user.id, 'u1');
		assert.deepEqual(result.capabilities, { admin: true, fullAdmin: true });
	}
});
