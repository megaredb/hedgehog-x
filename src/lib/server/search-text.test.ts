import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { searchTextGroups } from './search-text';

describe('searchTextGroups', () => {
	it('finds profile interface strings by substring', () => {
		const groups = searchTextGroups('прослу', { signedIn: true, isAdmin: false });
		const items = groups.find((group) => group.key === 'interface')?.items ?? [];
		assert.ok(items.some((item) => item.title === 'Часов прослушано'));
		assert.ok(items.some((item) => item.title === 'Прослушивание глав'));
		assert.equal(
			items.find((item) => item.title === 'Часов прослушано')?.href,
			'/profile?tab=listening'
		);
		assert.equal(
			items.find((item) => item.title === 'Прослушивание глав')?.href,
			'/profile?tab=streaks'
		);
	});

	it('points profile/settings tab text at the correct tab/section', () => {
		const profile = searchTextGroups('сумма донатов', { signedIn: true, isAdmin: false });
		assert.equal(
			profile.find((group) => group.key === 'interface')?.items[0]?.href,
			'/profile?tab=donations'
		);
		const settings = searchTextGroups('очистить кэш', { signedIn: true, isAdmin: false });
		assert.ok(
			settings
				.find((group) => group.key === 'interface')
				?.items.some((item) => item.href === '/settings?section=storage')
		);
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

	it('maps notification section metadata to the settings tab and category labels to notification tabs', () => {
		const settings = searchTextGroups('тихая доставка', { signedIn: true, isAdmin: false });
		assert.equal(
			settings.find((group) => group.key === 'interface')?.items[0]?.href,
			'/settings?section=notifications'
		);
		const notifications = searchTextGroups('важное', { signedIn: true, isAdmin: false });
		assert.ok(
			notifications
				.find((group) => group.key === 'interface')
				?.items.some((item) => item.href === '/notifications?category=important')
		);
	});
});
