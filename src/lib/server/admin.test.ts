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

test('user is rejected by requireAdmin and requireFullAdmin with 403', () => {
	for (const guard of [requireAdmin, requireFullAdmin]) {
		assert.throws(
			() => guard(localsWithRole('user')),
			(error: unknown) => (error as { status?: number }).status === 403
		);
	}
});

test('guest is rejected with 401', () => {
	const guest = { user: null } as unknown as App.Locals;
	for (const guard of [requireAdmin, requireFullAdmin]) {
		assert.throws(
			() => guard(guest),
			(error: unknown) => (error as { status?: number }).status === 401
		);
	}
});
