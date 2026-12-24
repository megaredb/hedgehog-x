import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	formatScheduledAt,
	isNavHrefActive,
	nextHeaderHidden,
	notificationBadgeText,
	notificationsAriaLabel,
	premiumUntilLabel,
	syncQueueAriaLabel,
	themeToggleMeta
} from './nav-model';

describe('navigation active-link helper', () => {
	it('keeps the home link exact', () => {
		assert.equal(isNavHrefActive('/', '/'), true);
		assert.equal(isNavHrefActive('/books', '/'), false);
		assert.equal(isNavHrefActive('/books/', '/'), false);
	});

	it('matches catalog, broadcasts and admin sub-routes', () => {
		assert.equal(isNavHrefActive('/books', '/books'), true);
		assert.equal(isNavHrefActive('/books/abc', '/books'), true);
		assert.equal(isNavHrefActive('/bookshelf', '/books'), false);
		assert.equal(isNavHrefActive('/broadcasts/42', '/broadcasts'), true);
		assert.equal(isNavHrefActive('/admin/users', '/admin'), true);
		assert.equal(isNavHrefActive('/administer', '/admin'), false);
	});

	it('matches every other link exactly', () => {
		assert.equal(isNavHrefActive('/bookmarks', '/bookmarks'), true);
		assert.equal(isNavHrefActive('/bookmarks/abc', '/bookmarks'), false);
		assert.equal(isNavHrefActive('/settings', '/bookmarks'), false);
	});
});

describe('notification and sync badge labels', () => {
	it('caps the notification counter at 99+', () => {
		assert.equal(notificationBadgeText(0), '0');
		assert.equal(notificationBadgeText(7), '7');
		assert.equal(notificationBadgeText(99), '99');
		assert.equal(notificationBadgeText(100), '99+');
	});

	it('includes the counter in the accessible name only when it is visible', () => {
		assert.equal(notificationsAriaLabel(0, 'Уведомления'), 'Уведомления');
		assert.equal(notificationsAriaLabel(3, 'Уведомления'), 'Уведомления 3');
		assert.equal(notificationsAriaLabel(120, 'Уведомления'), 'Уведомления 99+');
	});

	it('labels the sync queue with and without a pending count', () => {
		assert.equal(syncQueueAriaLabel(0), 'Очередь синхронизации');
		assert.equal(syncQueueAriaLabel(5), 'Очередь синхронизации 5');
	});
});

describe('mobile header scroll-hide state machine', () => {
	it('never hides the header on the home showcase', () => {
		assert.equal(
			nextHeaderHidden({ pathname: '/', scrollTop: 500, delta: 80, hidden: true }),
			false
		);
	});

	it('shows the header near the top', () => {
		assert.equal(
			nextHeaderHidden({ pathname: '/books', scrollTop: 20, delta: 40, hidden: true }),
			false
		);
		assert.equal(
			nextHeaderHidden({ pathname: '/books', scrollTop: 95, delta: 40, hidden: true }),
			false
		);
	});

	it('applies the 6px directional hysteresis', () => {
		assert.equal(
			nextHeaderHidden({ pathname: '/books', scrollTop: 400, delta: 7, hidden: false }),
			true
		);
		assert.equal(
			nextHeaderHidden({ pathname: '/books', scrollTop: 400, delta: 6, hidden: false }),
			false
		);
		assert.equal(
			nextHeaderHidden({ pathname: '/books', scrollTop: 400, delta: -7, hidden: true }),
			false
		);
		assert.equal(
			nextHeaderHidden({ pathname: '/books', scrollTop: 400, delta: -6, hidden: true }),
			true
		);
		assert.equal(
			nextHeaderHidden({ pathname: '/books', scrollTop: 400, delta: 3, hidden: true }),
			true
		);
	});
});

describe('subscription CTA label', () => {
	it('describes every subscription state', () => {
		assert.equal(premiumUntilLabel({ active: false, lifetime: false }), 'Оформить подписку');
		assert.equal(premiumUntilLabel({ active: true, lifetime: true }), 'Бессрочный доступ');
		assert.equal(premiumUntilLabel({ active: true, lifetime: false }), 'Подписка активна');
		assert.equal(
			premiumUntilLabel({ active: true, lifetime: false, expiresAt: 'not-a-date' }),
			'Подписка активна'
		);
	});

	it('formats the expiry date in Moscow time without the year suffix', () => {
		assert.equal(
			premiumUntilLabel({ active: true, lifetime: false, expiresAt: '2026-03-15T10:00:00Z' }),
			'Подписка активна до 15 марта'
		);
	});
});

describe('theme toggle labels', () => {
	it('describes the action that the current theme allows', () => {
		assert.deepEqual(themeToggleMeta('dark'), {
			title: 'Светлая тема',
			ariaLabel: 'Включить светлую тему'
		});
		assert.deepEqual(themeToggleMeta('light'), {
			title: 'Тёмная тема',
			ariaLabel: 'Включить тёмную тему'
		});
	});
});

describe('scheduled broadcast time label', () => {
	it('formats a valid ISO timestamp in the requested time zone', () => {
		assert.equal(formatScheduledAt('2026-03-15T10:00:00Z', 'Europe/Moscow'), '15 марта в 13:00');
	});

	it('falls back to «Скоро» for missing or invalid dates', () => {
		assert.equal(formatScheduledAt('', 'Europe/Moscow'), 'Скоро');
		assert.equal(formatScheduledAt('nonsense', 'Europe/Moscow'), 'Скоро');
	});
});
