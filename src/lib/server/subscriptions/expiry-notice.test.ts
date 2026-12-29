import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	SUBSCRIPTION_EXPIRY_AFTER_WINDOW_DAYS,
	buildSubscriptionExpiryNotice,
	resolveSubscriptionExpiryNotice,
	subscriptionExpiryDedupeKey
} from './expiry-notice';

const NOW = new Date('2026-12-29T12:00:00.000Z');
const DAY_MS = 86_400_000;
const at = (offsetMs: number) => new Date(NOW.getTime() + offsetMs);

const eligible = {
	manualExpiresAt: at(3 * DAY_MS),
	isLifetime: false,
	blocked: false,
	revoked: false,
	hasActiveSource: false,
	preferenceEnabled: true
};

describe('subscription expiry notices', () => {
	it('builds the pre-expiry notice at the 3-day boundary', () => {
		const notice = buildSubscriptionExpiryNotice(at(3 * DAY_MS), NOW);
		assert.ok(notice);
		assert.equal(notice.phase, 'before');
		assert.equal(notice.title, 'Подписка Premium истекает через 3 дня');
		assert.match(notice.body, /1 января 2027/);
		assert.equal(notice.href, '/subscription');
		assert.equal(notice.dedupeKey, subscriptionExpiryDedupeKey('before', at(3 * DAY_MS)));
		assert.equal(buildSubscriptionExpiryNotice(at(3 * DAY_MS + 1), NOW), null);
	});

	it('pluralizes the days left before expiry', () => {
		assert.equal(
			buildSubscriptionExpiryNotice(at(1 * DAY_MS + 1), NOW)?.title,
			'Подписка Premium истекает через 2 дня'
		);
		assert.equal(
			buildSubscriptionExpiryNotice(at(6 * 3_600_000), NOW)?.title,
			'Подписка Premium истекает через 1 день'
		);
	});

	it('builds the post-expiry notice inside the catch-up window only', () => {
		const notice = buildSubscriptionExpiryNotice(at(-60_000), NOW);
		assert.ok(notice);
		assert.equal(notice.phase, 'after');
		assert.equal(notice.title, 'Подписка Premium истекла');
		assert.match(notice.body, /29 декабря 2026/);
		assert.equal(notice.dedupeKey, subscriptionExpiryDedupeKey('after', at(-60_000)));
		assert.ok(
			buildSubscriptionExpiryNotice(at(-SUBSCRIPTION_EXPIRY_AFTER_WINDOW_DAYS * DAY_MS), NOW)
		);
		assert.equal(
			buildSubscriptionExpiryNotice(at(-(SUBSCRIPTION_EXPIRY_AFTER_WINDOW_DAYS + 1) * DAY_MS), NOW),
			null
		);
		assert.equal(buildSubscriptionExpiryNotice(NOW, NOW)?.phase, 'after');
	});

	it('keys dedupe to the exact expiry and the notice phase', () => {
		const expiry = at(3 * DAY_MS);
		assert.notEqual(
			subscriptionExpiryDedupeKey('before', expiry),
			subscriptionExpiryDedupeKey('after', expiry)
		);
		assert.notEqual(
			subscriptionExpiryDedupeKey('before', expiry),
			subscriptionExpiryDedupeKey('before', at(2 * DAY_MS))
		);
		assert.ok(subscriptionExpiryDedupeKey('before', expiry).length <= 255);
	});

	it('respects the switch and skips inactive or covered subscriptions', () => {
		const notice = resolveSubscriptionExpiryNotice(eligible, NOW);
		assert.ok(notice);
		assert.equal(
			resolveSubscriptionExpiryNotice({ ...eligible, preferenceEnabled: false }, NOW),
			null
		);
		assert.equal(resolveSubscriptionExpiryNotice({ ...eligible, isLifetime: true }, NOW), null);
		assert.equal(resolveSubscriptionExpiryNotice({ ...eligible, blocked: true }, NOW), null);
		assert.equal(resolveSubscriptionExpiryNotice({ ...eligible, revoked: true }, NOW), null);
		assert.equal(
			resolveSubscriptionExpiryNotice({ ...eligible, hasActiveSource: true }, NOW),
			null
		);
		assert.equal(
			resolveSubscriptionExpiryNotice({ ...eligible, manualExpiresAt: null }, NOW),
			null
		);
	});
});
