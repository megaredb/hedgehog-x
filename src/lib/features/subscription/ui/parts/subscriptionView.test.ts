import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pluralDays } from '$lib/entities/subscription';
import { strings } from '$lib/shared/constants';
import { formatMoscowDateLong, formatMoscowDateTime } from '$lib/shared/lib/utils';
import {
	filterDonationEvents,
	filterHistoryEvents,
	inSubscriptionPeriod,
	latestSourceCheck,
	subscriptionEventLabel,
	subscriptionStatusText,
	subscriptionStatusTitle,
	type SubscriptionEventView,
	type SubscriptionSummaryView
} from './subscriptionView';

const NOW = new Date('2026-12-24T09:00:00Z');
const NOW_MS = NOW.getTime();

function summary(overrides: Partial<SubscriptionSummaryView> = {}): SubscriptionSummaryView {
	return {
		active: false,
		isLifetime: false,
		blocked: false,
		blockedReason: null,
		revoked: false,
		revokedDaysLeft: null,
		expiresAt: null,
		expiredAt: null,
		daysLeft: null,
		boostyActive: false,
		telegramActive: false,
		discordActive: false,
		telegramCheckedAt: null,
		discordCheckedAt: null,
		...overrides
	};
}

function event(overrides: Partial<SubscriptionEventView> = {}): SubscriptionEventView {
	return {
		id: 'event-1',
		type: 'donation',
		source: 'sber',
		days: null,
		amountRub: 140,
		pricePerDay: null,
		afterLifetime: null,
		note: null,
		createdAt: '2026-12-20T10:00:00Z',
		...overrides
	};
}

function filters(overrides: Partial<Parameters<typeof filterDonationEvents>[1]> = {}) {
	return { query: '', sort: 'new', period: 'all', source: 'all', ...overrides };
}

describe('latestSourceCheck', () => {
	it('returns null when neither source was checked', () => {
		assert.equal(latestSourceCheck(summary()), null);
	});

	it('returns the latest check across Telegram and Discord', () => {
		const checked = latestSourceCheck(
			summary({
				telegramCheckedAt: '2026-12-20T10:00:00Z',
				discordCheckedAt: new Date('2026-12-22T10:00:00Z')
			})
		);
		assert.equal(checked, new Date('2026-12-22T10:00:00Z').getTime());
	});

	it('ignores a missing check on one source', () => {
		const checked = latestSourceCheck(
			summary({ telegramCheckedAt: new Date('2026-12-20T10:00:00Z') })
		);
		assert.equal(checked, new Date('2026-12-20T10:00:00Z').getTime());
	});
});

describe('subscriptionStatusTitle', () => {
	it('prefers blocked, then revoked, lifetime, active and inactive', () => {
		assert.equal(
			subscriptionStatusTitle(
				summary({ blocked: true, revoked: true, isLifetime: true, active: true })
			),
			strings.subscription.statusBlocked
		);
		assert.equal(
			subscriptionStatusTitle(summary({ revoked: true, isLifetime: true, active: true })),
			strings.subscription.statusRevoked
		);
		assert.equal(
			subscriptionStatusTitle(summary({ isLifetime: true, active: true })),
			strings.subscription.statusLifetime
		);
		assert.equal(
			subscriptionStatusTitle(summary({ active: true })),
			strings.subscription.statusActive
		);
		assert.equal(subscriptionStatusTitle(summary()), strings.subscription.statusInactive);
	});
});

describe('subscriptionStatusText', () => {
	it('uses a custom block reason or the fallback', () => {
		assert.equal(
			subscriptionStatusText(summary({ blocked: true, blockedReason: 'Долг' }), null),
			'Долг'
		);
		assert.equal(
			subscriptionStatusText(summary({ blocked: true }), null),
			strings.subscription.statusBlockedTextFallback
		);
	});

	it('describes revoked days and revoked without a stored remainder', () => {
		assert.equal(
			subscriptionStatusText(summary({ revoked: true, revokedDaysLeft: 5 }), null),
			strings.subscription.statusRevokedWithDays(5, pluralDays(5))
		);
		assert.equal(
			subscriptionStatusText(summary({ revoked: true }), null),
			strings.subscription.statusRevokedNoDays
		);
	});

	it('describes lifetime, admin expiry with days left, and expiry date', () => {
		assert.equal(
			subscriptionStatusText(summary({ isLifetime: true, active: true }), null),
			strings.subscription.statusLifetimeText
		);
		const expiresAt = new Date('2026-12-31T12:00:00Z');
		assert.equal(
			subscriptionStatusText(summary({ active: true, expiresAt, daysLeft: 7 }), null),
			strings.subscription.statusAdminUntil(formatMoscowDateLong(expiresAt)) +
				strings.subscription.statusDaysLeftSuffix(7, pluralDays(7))
		);
		assert.equal(
			subscriptionStatusText(summary({ active: true, expiresAt }), null),
			strings.subscription.statusAdminUntil(formatMoscowDateLong(expiresAt))
		);
		assert.equal(
			subscriptionStatusText(summary({ expiredAt: expiresAt }), null),
			strings.subscription.statusExpiredAt(formatMoscowDateTime(expiresAt))
		);
	});

	it('falls back to the last expiry date, then Boosty, then the inactive hint', () => {
		const lastExpiresAt = new Date('2026-12-01T12:00:00Z');
		assert.equal(
			subscriptionStatusText(summary(), lastExpiresAt),
			strings.subscription.statusExpiredAt(formatMoscowDateTime(lastExpiresAt))
		);
		assert.equal(
			subscriptionStatusText(summary({ boostyActive: true }), null),
			strings.subscription.statusBoostyActive
		);
		assert.equal(subscriptionStatusText(summary(), null), strings.subscription.statusInactiveHint);
	});
});

describe('subscriptionEventLabel', () => {
	it('labels manual grants by lifetime or days', () => {
		assert.equal(
			subscriptionEventLabel(event({ type: 'grant', afterLifetime: true })),
			strings.subscription.eventGrantLifetime
		);
		assert.equal(
			subscriptionEventLabel(event({ type: 'grant', afterLifetime: false, days: 3 })),
			strings.subscription.eventGrantDays(3, pluralDays(3))
		);
	});

	it('appends amounts to donation and balance events only when non-zero', () => {
		assert.equal(
			subscriptionEventLabel(event({ amountRub: 1500 })),
			`${strings.subscription.eventDonation} · 1${'\u00A0'}500 ₽`
		);
		assert.equal(
			subscriptionEventLabel(event({ type: 'donation', amountRub: 0 })),
			strings.subscription.eventDonation
		);
		assert.equal(
			subscriptionEventLabel(event({ type: 'balance_charge', amountRub: 7 })),
			strings.subscription.eventBalanceCharge + ' · 7 ₽'
		);
		assert.equal(
			subscriptionEventLabel(event({ type: 'balance_credit', amountRub: null })),
			strings.subscription.eventBalanceCredit
		);
	});

	it('uses provider-specific source labels and falls back for unknown types', () => {
		assert.equal(
			subscriptionEventLabel(event({ type: 'source_activate', source: 'telegram' })),
			strings.subscription.eventSourceActivateTg
		);
		assert.equal(
			subscriptionEventLabel(event({ type: 'source_activate', source: 'discord' })),
			strings.subscription.eventSourceActivateDc
		);
		assert.equal(
			subscriptionEventLabel(event({ type: 'source_deactivate', source: 'telegram' })),
			strings.subscription.eventSourceDeactivateTg
		);
		assert.equal(
			subscriptionEventLabel(event({ type: 'source_deactivate', source: 'discord' })),
			strings.subscription.eventSourceDeactivateDc
		);
		assert.equal(
			subscriptionEventLabel(event({ type: 'revoke' })),
			strings.subscription.eventRevoke
		);
		assert.equal(subscriptionEventLabel(event({ type: 'unknown_event' })), 'unknown_event');
	});
});

describe('inSubscriptionPeriod', () => {
	it('treats all as unbounded and compares against the day window', () => {
		assert.equal(inSubscriptionPeriod('2000-01-01T00:00:00Z', 'all', NOW_MS), true);
		assert.equal(inSubscriptionPeriod('2026-12-01T09:00:00Z', '30', NOW_MS), true);
		assert.equal(inSubscriptionPeriod('2026-11-01T09:00:00Z', '30', NOW_MS), false);
		assert.equal(inSubscriptionPeriod('2026-11-01T09:00:00Z', '365', NOW_MS), true);
	});
});

describe('filterDonationEvents', () => {
	const donations = [
		event({
			id: 'a',
			amountRub: 100,
			note: 'На аудиокниги',
			source: 'sber',
			createdAt: '2026-12-20T10:00:00Z'
		}),
		event({
			id: 'b',
			amountRub: 500,
			note: 'Boosty',
			source: 'boosty',
			createdAt: '2026-12-22T10:00:00Z'
		}),
		event({ id: 'c', amountRub: 50, note: null, source: 'ton', createdAt: '2026-11-20T10:00:00Z' }),
		event({
			id: 'd',
			type: 'grant',
			amountRub: 300,
			note: 'Грант',
			source: 'manual',
			createdAt: '2026-12-23T10:00:00Z'
		})
	];

	it('keeps only donations', () => {
		assert.deepEqual(
			filterDonationEvents(donations, filters(), NOW_MS).map((item) => item.id),
			['b', 'a', 'c']
		);
	});

	it('filters by source, period and query (note or amount)', () => {
		assert.deepEqual(
			filterDonationEvents(donations, filters({ source: 'boosty' }), NOW_MS).map((item) => item.id),
			['b']
		);
		assert.deepEqual(
			filterDonationEvents(donations, filters({ period: '30' }), NOW_MS).map((item) => item.id),
			['b', 'a']
		);
		assert.deepEqual(
			filterDonationEvents(donations, filters({ query: '  АУДИО  ' }), NOW_MS).map(
				(item) => item.id
			),
			['a']
		);
		assert.deepEqual(
			filterDonationEvents(donations, filters({ query: '500' }), NOW_MS).map((item) => item.id),
			['b']
		);
	});

	it('sorts by date and amount in both directions', () => {
		assert.deepEqual(
			filterDonationEvents(donations, filters({ sort: 'old' }), NOW_MS).map((item) => item.id),
			['c', 'a', 'b']
		);
		assert.deepEqual(
			filterDonationEvents(donations, filters({ sort: 'amount_desc' }), NOW_MS).map(
				(item) => item.id
			),
			['b', 'a', 'c']
		);
		assert.deepEqual(
			filterDonationEvents(donations, filters({ sort: 'amount_asc' }), NOW_MS).map(
				(item) => item.id
			),
			['c', 'a', 'b']
		);
	});

	it('does not mutate the input list', () => {
		const before = donations.map((item) => item.id);
		filterDonationEvents(donations, filters({ sort: 'amount_desc' }), NOW_MS);
		assert.deepEqual(
			donations.map((item) => item.id),
			before
		);
	});
});

describe('filterHistoryEvents', () => {
	const events = [
		event({
			id: 'a',
			type: 'grant',
			days: 5,
			amountRub: null,
			note: 'Ручной грант',
			source: 'manual',
			createdAt: '2026-12-20T10:00:00Z'
		}),
		event({
			id: 'b',
			type: 'donation',
			amountRub: 700,
			note: 'Спасибо',
			source: 'telegram',
			createdAt: '2026-12-22T10:00:00Z'
		}),
		event({
			id: 'c',
			type: 'balance_charge',
			amountRub: 7,
			note: null,
			source: 'balance',
			createdAt: '2026-11-01T10:00:00Z'
		})
	];

	it('searches across the event label, note and source', () => {
		assert.deepEqual(
			filterHistoryEvents(events, filters({ query: 'Начислено' }), NOW_MS).map((item) => item.id),
			['a']
		);
		assert.deepEqual(
			filterHistoryEvents(events, filters({ query: 'спасибо' }), NOW_MS).map((item) => item.id),
			['b']
		);
		assert.deepEqual(
			filterHistoryEvents(events, filters({ query: 'telegram' }), NOW_MS).map((item) => item.id),
			['b']
		);
	});

	it('filters by source and period and honors date sort', () => {
		assert.deepEqual(
			filterHistoryEvents(events, filters({ source: 'balance' }), NOW_MS).map((item) => item.id),
			['c']
		);
		assert.deepEqual(
			filterHistoryEvents(events, filters({ period: '30' }), NOW_MS).map((item) => item.id),
			['b', 'a']
		);
		assert.deepEqual(
			filterHistoryEvents(events, filters({ sort: 'old' }), NOW_MS).map((item) => item.id),
			['c', 'a', 'b']
		);
	});
});
