import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAdminRole, requireAdmin, requireFullAdmin } from '$lib/server/admin';

function localsWithRole(role: 'user' | 'admin' | 'author') {
	return { user: { id: 'u1', role } } as unknown as App.Locals;
}

test('author has the same elevated rights as admin', () => {
	for (const role of ['admin', 'author'] as const) {
		assert.equal(isAdminRole(role), true);
		assert.equal(requireAdmin(localsWithRole(role)).role, role);
		assert.equal(requireFullAdmin(localsWithRole(role)).role, role);
	}
});

test('regular user and guest get 404 from requireAdmin and requireFullAdmin', () => {
	const guest = { user: null } as unknown as App.Locals;
	for (const guard of [requireAdmin, requireFullAdmin]) {
		for (const locals of [localsWithRole('user'), guest]) {
			assert.throws(
				() => guard(locals),
				(error: unknown) => (error as { status?: number }).status === 404
			);
		}
	}
});
