import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	ADMIN_NAV_ENTRIES,
	adminNavOverflow,
	adminNavScrollTarget,
	isAdminNavActive
} from './admin-nav';

describe('admin nav entries', () => {
	it('keeps all 12 sections in order with unique hrefs', () => {
		assert.deepEqual(
			ADMIN_NAV_ENTRIES.map((entry) => entry.href),
			[
				'/admin',
				'/admin/content',
				'/admin/media',
				'/admin/moments',
				'/admin/broadcasts',
				'/admin/chat',
				'/admin/subscriptions',
				'/admin/users',
				'/admin/notifications',
				'/admin/analytics',
				'/admin/errors',
				'/admin/site'
			]
		);
		assert.equal(new Set(ADMIN_NAV_ENTRIES.map((entry) => entry.href)).size, 12);
	});

	it('gives every section a non-empty label', () => {
		for (const entry of ADMIN_NAV_ENTRIES) {
			assert.ok(entry.label.trim().length > 0, entry.href);
		}
	});
});

describe('isAdminNavActive', () => {
	it('matches the overview only exactly', () => {
		assert.equal(isAdminNavActive('/admin', '/admin'), true);
		assert.equal(isAdminNavActive('/admin', '/admin/content'), false);
		assert.equal(isAdminNavActive('/admin', '/admin/'), false);
	});

	it('matches a section by path prefix', () => {
		assert.equal(isAdminNavActive('/admin/content', '/admin/content'), true);
		assert.equal(isAdminNavActive('/admin/content', '/admin/content/chapter/7'), true);
		assert.equal(isAdminNavActive('/admin/users', '/admin/users'), true);
	});

	it('does not mark a different section active', () => {
		assert.equal(isAdminNavActive('/admin/users', '/admin/content'), false);
		assert.equal(isAdminNavActive('/admin/content', '/admin/users'), false);
	});
});

describe('adminNavOverflow', () => {
	it('reports only the right edge at the start of the scroll', () => {
		assert.deepEqual(adminNavOverflow({ scrollLeft: 0, clientWidth: 200, scrollWidth: 400 }), {
			canScrollLeft: false,
			canScrollRight: true
		});
	});

	it('reports both edges while scrolled in the middle', () => {
		assert.deepEqual(adminNavOverflow({ scrollLeft: 100, clientWidth: 200, scrollWidth: 400 }), {
			canScrollLeft: true,
			canScrollRight: true
		});
	});

	it('reports only the left edge at the end of the scroll', () => {
		assert.deepEqual(adminNavOverflow({ scrollLeft: 200, clientWidth: 200, scrollWidth: 400 }), {
			canScrollLeft: true,
			canScrollRight: false
		});
	});

	it('reports no overflow when everything fits', () => {
		assert.deepEqual(adminNavOverflow({ scrollLeft: 0, clientWidth: 500, scrollWidth: 500 }), {
			canScrollLeft: false,
			canScrollRight: false
		});
	});

	it('keeps the original 2px edge tolerance', () => {
		assert.equal(
			adminNavOverflow({ scrollLeft: 2, clientWidth: 200, scrollWidth: 400 }).canScrollLeft,
			false
		);
		assert.equal(
			adminNavOverflow({ scrollLeft: 3, clientWidth: 200, scrollWidth: 400 }).canScrollLeft,
			true
		);
		assert.equal(
			adminNavOverflow({ scrollLeft: 197, clientWidth: 200, scrollWidth: 400 }).canScrollRight,
			true
		);
		assert.equal(
			adminNavOverflow({ scrollLeft: 198, clientWidth: 200, scrollWidth: 400 }).canScrollRight,
			false
		);
	});
});

describe('adminNavScrollTarget', () => {
	const base = { navLeft: 0, itemWidth: 100, scrollLeft: 0, clientWidth: 400 };

	it('returns null when the nav does not overflow', () => {
		assert.equal(
			adminNavScrollTarget({ ...base, navWidth: 400, itemLeft: 0, scrollWidth: 400 }),
			null
		);
		assert.equal(
			adminNavScrollTarget({ ...base, navWidth: 400, itemLeft: 0, scrollWidth: 401 }),
			null
		);
	});

	it('centers the active item inside the scrollable range', () => {
		assert.equal(
			adminNavScrollTarget({
				...base,
				navWidth: 400,
				itemLeft: 700,
				scrollWidth: 1600,
				scrollLeft: 400
			}),
			950
		);
	});

	it('accounts for the nav offset and the item width', () => {
		assert.equal(
			adminNavScrollTarget({
				...base,
				navLeft: 100,
				navWidth: 500,
				itemLeft: 400,
				scrollLeft: 50,
				scrollWidth: 1200,
				clientWidth: 500
			}),
			150
		);
	});

	it('clamps to zero at the left edge', () => {
		assert.equal(
			adminNavScrollTarget({ ...base, navWidth: 400, itemLeft: 10, scrollWidth: 1600 }),
			0
		);
	});

	it('clamps to the maximum scroll at the right edge', () => {
		assert.equal(
			adminNavScrollTarget({
				...base,
				navWidth: 400,
				itemLeft: 700,
				scrollWidth: 1200,
				scrollLeft: 400
			}),
			800
		);
	});
});
