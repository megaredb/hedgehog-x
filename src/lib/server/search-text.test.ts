import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { searchTextGroups } from './search-text';

describe('searchTextGroups', () => {
	it('finds profile interface strings by substring', () => {
		const groups = searchTextGroups('прослу', { signedIn: true, isAdmin: false });
		const items = groups.find((group) => group.key === 'interface')?.items ?? [];
		assert.ok(items.some((item) => item.title === 'Часов прослушано'));
		assert.ok(items.some((item) => item.title === 'Прослушивание глав'));
	});

	it('hides protected profile text links from guests', () => {
		const groups = searchTextGroups('прослу', { signedIn: false, isAdmin: false });
		assert.equal(
			groups.some(
				(group) => group.key === 'interface' && group.items.some((item) => item.href === '/profile')
			),
			false
		);
		assert.equal(
			groups.some((group) => group.key === 'admin'),
			false
		);
	});

	it('adds admin strings and admin destinations only for admins', () => {
		const admin = searchTextGroups('пользователи', { signedIn: true, isAdmin: true });
		const adminItems = admin.find((group) => group.key === 'admin')?.items ?? [];
		assert.ok(adminItems.some((item) => item.href === '/admin/users'));
		assert.equal(
			searchTextGroups('пользователи', { signedIn: true, isAdmin: false }).some(
				(group) => group.key === 'admin'
			),
			false
		);
	});
});
