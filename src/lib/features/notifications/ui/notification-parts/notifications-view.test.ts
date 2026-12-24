import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	allNotificationIds,
	areAllNotificationsSelected,
	formatNotificationDate,
	notificationCategoryQuery,
	notificationFilterFromValue,
	notificationFilterHref,
	notificationTabClass,
	notificationTabCountClass,
	notificationThumbKind,
	notificationUnreadHref,
	toggleNotificationSelection,
	visibleNotificationSelection
} from './notifications-view';

describe('notificationCategoryQuery', () => {
	it('keeps the default updates tab without a query', () => {
		assert.equal(notificationCategoryQuery('updates'), '');
	});

	it('adds the category and the default important kind', () => {
		assert.equal(notificationCategoryQuery('broadcasts'), '?category=broadcasts');
		assert.equal(notificationCategoryQuery('proposals'), '?category=proposals');
		assert.equal(notificationCategoryQuery('important'), '?category=important&kind=payment');
		assert.equal(
			notificationCategoryQuery('important', 'system'),
			'?category=important&kind=system'
		);
	});
});

describe('notificationFilterHref', () => {
	it('sets the read filter and drops the page', () => {
		assert.equal(
			notificationFilterHref(
				new URL('https://site.test/notifications?category=proposals&page=3'),
				'read'
			),
			'/notifications?category=proposals&filter=read'
		);
	});

	it('removes the filter when switching back to unread', () => {
		assert.equal(
			notificationFilterHref(
				new URL('https://site.test/notifications?filter=read&page=2&category=updates'),
				'unread'
			),
			'/notifications?category=updates'
		);
	});
});

describe('notificationUnreadHref', () => {
	it('removes the read filter and page but keeps the category', () => {
		assert.equal(
			notificationUnreadHref(
				new URL('https://site.test/notifications?filter=read&page=4&category=important&kind=system')
			),
			'/notifications?category=important&kind=system'
		);
	});
});

describe('formatNotificationDate', () => {
	it('formats a date in Moscow time', () => {
		assert.equal(formatNotificationDate('2026-01-05T10:00:00.000Z'), '05.01.2026');
		assert.equal(formatNotificationDate('2025-12-31T22:30:00.000Z'), '01.01.2026');
	});

	it('returns an empty string for an invalid date', () => {
		assert.equal(formatNotificationDate('not-a-date'), '');
		assert.equal(formatNotificationDate(''), '');
	});
});

describe('notificationThumbKind', () => {
	it('maps every known kind to its icon branch', () => {
		assert.equal(notificationThumbKind('payment'), 'payment');
		assert.equal(notificationThumbKind('system'), 'system');
		assert.equal(notificationThumbKind('proposal'), 'proposal');
		assert.equal(notificationThumbKind('broadcast_official'), 'broadcast');
		assert.equal(notificationThumbKind('broadcast_community'), 'broadcast');
		assert.equal(notificationThumbKind('new_chapter'), 'book');
		assert.equal(notificationThumbKind('unknown'), 'book');
	});
});

describe('notification selection', () => {
	const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

	it('toggles a single id in and out', () => {
		assert.deepEqual(toggleNotificationSelection([], 'a', true), ['a']);
		assert.deepEqual(toggleNotificationSelection(['a'], 'a', true), ['a']);
		assert.deepEqual(toggleNotificationSelection(['a', 'b'], 'a', false), ['b']);
		assert.deepEqual(toggleNotificationSelection(['a'], 'b', false), ['a']);
	});

	it('collects all page ids', () => {
		assert.deepEqual(allNotificationIds(items), ['a', 'b', 'c']);
	});

	it('prunes ids that are no longer visible', () => {
		assert.deepEqual(visibleNotificationSelection(['a', 'x', 'c'], items), ['a', 'c']);
		assert.deepEqual(visibleNotificationSelection(['x'], items), []);
	});

	it('treats only a non-empty fully selected list as all selected', () => {
		assert.equal(areAllNotificationsSelected(['a', 'b', 'c'], items), true);
		assert.equal(areAllNotificationsSelected(['a', 'b', 'c'], []), false);
		assert.equal(areAllNotificationsSelected(['a'], items), false);
	});
});

describe('notification filter value', () => {
	it('reads the select value as read or unread', () => {
		assert.equal(notificationFilterFromValue('read'), 'read');
		assert.equal(notificationFilterFromValue('unread'), 'unread');
		assert.equal(notificationFilterFromValue('anything'), 'unread');
	});
});

describe('notification tab classes', () => {
	it('switches active/compact sizes', () => {
		const active = notificationTabClass(true);
		const idle = notificationTabClass(false);
		assert.match(active, /bg-primary text-primary-foreground/);
		assert.match(idle, /text-muted-foreground/);
		assert.match(notificationTabClass(true, true), /text-xs/);
		assert.match(notificationTabClass(true, false), /text-sm/);
		assert.match(notificationTabCountClass(true), /text-\[10px\]/);
		assert.match(notificationTabCountClass(false), /text-\[11px\]/);
	});
});
