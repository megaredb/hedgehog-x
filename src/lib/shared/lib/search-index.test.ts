import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SEARCH_GROUP_LIMIT } from '$lib/shared/lib/search';
import { searchStaticEntries, searchStaticGroups } from './search-index';

const guest = { signedIn: false, isAdmin: false, donorsVisible: true };
const member = { signedIn: true, isAdmin: false, donorsVisible: true };
const admin = { signedIn: true, isAdmin: true, donorsVisible: false };

describe('global search static catalogue', () => {
	it('requires a session for profile/notifications and an admin for the admin panel', () => {
		assert.equal(
			searchStaticEntries('уведомления', guest).some((entry) => entry.id === 'menu-notifications'),
			false
		);
		assert.equal(
			searchStaticEntries('уведомления', member).some((entry) => entry.id === 'menu-notifications'),
			true
		);
		assert.equal(searchStaticEntries('профиль', guest).length, 0);
		assert.equal(
			searchStaticEntries('профиль', member).some((entry) => entry.id === 'menu-profile'),
			true
		);
		assert.equal(searchStaticEntries('админ', guest).length, 0);
		assert.equal(
			searchStaticEntries('админ', member).some((entry) => entry.id === 'menu-admin'),
			false
		);
		assert.equal(
			searchStaticEntries('админ', admin).some((entry) => entry.id === 'menu-admin'),
			true
		);
	});

	it('hides the donors page when it is disabled, but keeps an admin preview entry', () => {
		const hidden = { ...guest, donorsVisible: false };
		assert.equal(
			searchStaticEntries('донатер', hidden).some((entry) => entry.id === 'page-donors'),
			false
		);
		assert.equal(
			searchStaticEntries('донатер', guest).some((entry) => entry.id === 'page-donors'),
			true
		);
		assert.equal(
			searchStaticEntries('донатер', admin).some((entry) => entry.id === 'page-donors'),
			true
		);
	});

	it('matches by title and keywords case-insensitively', () => {
		assert.equal(
			searchStaticEntries('ПОЛИТИКА', guest).some((entry) => entry.href === '/privacy'),
			true
		);
		assert.equal(
			searchStaticEntries('таймкоды', member).some((entry) => entry.id === 'menu-profile-moments'),
			true
		);
		assert.equal(
			searchStaticEntries('премиум', guest).some((entry) => entry.href === '/subscription'),
			true
		);
	});

	it('caps every static group to the shared result limit', () => {
		for (const group of searchStaticGroups('а', guest)) {
			assert.ok(group.items.length <= SEARCH_GROUP_LIMIT);
		}
	});
});
