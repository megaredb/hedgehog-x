import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminStrings } from '$lib/shared/constants';
import { pluralDays, type SubscriptionSummary } from '$lib/entities/subscription';
import {
	buildFilterFormQuery,
	currentSubscriptionLabel,
	eventLabel,
	eventMeta,
	expiryLabel,
	formatMoney,
	grantDaysValue,
	grantPreview,
	grantRemainder,
	grantSubmitLabel,
	hasActiveFilters,
	onlineSignature,
	parseSubscriptionFilter,
	presenceKindLabel,
	providerLabel,
	providerOptions,
	roleBadgeClass,
	roleBadgeLabel,
	subscriptionStatusClass,
	subscriptionStatusLabel,
	subscriptionTabs,
	timecodeBadge,
	useProviderTabs,
	withUsersQuery,
	type SubscriptionCounts,
	type UserEvent
} from './users-page';
import type { PresenceUserState } from '$lib/shared/lib/presence';

const EMPTY_COUNTS: SubscriptionCounts = {
	active: 0,
	boosty: 0,
	expiring: 0,
	lifetime: 0,
	blocked: 0
};

function summary(overrides: Partial<SubscriptionSummary> = {}): SubscriptionSummary {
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
		source: 'none',
		boostyActive: false,
		telegramActive: false,
		discordActive: false,
		telegramCheckedAt: null,
		discordCheckedAt: null,
		...overrides
	};
}

function event(overrides: Partial<UserEvent> = {}): UserEvent {
	return {
		id: 'event-1',
		type: 'grant',
		source: 'manual',
		days: null,
		amountRub: null,
		pricePerDay: null,
		beforeExpiresAt: null,
		afterExpiresAt: null,
		beforeLifetime: null,
		afterLifetime: null,
		provider: null,
		externalId: null,
		note: null,
		createdAt: new Date('2026-12-23T19:39:00Z'),
		...overrides
	};
}

function presence(track: PresenceUserState['track'] = null): PresenceUserState {
	return { listening: Boolean(track), track, lastSeenAt: 1 };
}

describe('admin users filter helpers', () => {
	it('labels providers and falls back to the raw provider id', () => {
		assert.equal(providerLabel('telegram-oidc'), 'Telegram');
		assert.equal(providerLabel('discord'), 'Discord');
		assert.equal(providerLabel('github'), 'github');
	});

	it('builds provider options with the all-option first', () => {
		const options = providerOptions(['discord']);
		assert.deepEqual(options[0], { value: 'all', label: adminStrings.analyticsSourceAll });
		assert.deepEqual(options[1], { value: 'discord', label: 'Discord' });
	});

	it('uses segmented tabs while there are fewer than three options', () => {
		assert.equal(useProviderTabs([{ value: 'a' }, { value: 'b' }]), true);
		assert.equal(useProviderTabs([{ value: 'a' }, { value: 'b' }, { value: 'c' }]), false);
	});

	it('computes subscription tab counts including the derived none bucket', () => {
		const tabs = subscriptionTabs(
			{ active: 3, boosty: 2, expiring: 1, lifetime: 1, blocked: 2 },
			10
		);
		assert.deepEqual(
			tabs.map((tab) => [tab.value, tab.count]),
			[
				['all', 10],
				['active', 3],
				['expiring', 1],
				['lifetime', 1],
				['none', 7],
				['blocked', 2]
			]
		);
		assert.equal(subscriptionTabs(EMPTY_COUNTS, 0)[4].count, 0);
	});

	it('only accepts known subscription filter literals', () => {
		assert.equal(parseSubscriptionFilter('expiring'), 'expiring');
		assert.equal(parseSubscriptionFilter('blocked'), 'blocked');
		assert.equal(parseSubscriptionFilter('bogus'), 'all');
		assert.equal(parseSubscriptionFilter(null), 'all');
	});

	it('detects any active filter or a non-first page', () => {
		const filters = {
			q: '',
			role: 'all',
			provider: 'all',
			sort: 'newest',
			subscription: 'all',
			online: false
		};
		assert.equal(hasActiveFilters(filters, 1), false);
		assert.equal(hasActiveFilters({ ...filters, q: 'анна' }, 1), true);
		assert.equal(hasActiveFilters({ ...filters, role: 'admin' }, 1), true);
		assert.equal(hasActiveFilters({ ...filters, provider: 'discord' }, 1), true);
		assert.equal(hasActiveFilters({ ...filters, subscription: 'active' }, 1), true);
		assert.equal(hasActiveFilters({ ...filters, online: true }, 1), true);
		assert.equal(hasActiveFilters(filters, 2), true);
	});

	it('builds a stable signature of online user ids', () => {
		assert.equal(onlineSignature({}), '');
		assert.equal(onlineSignature({ b: presence(), a: presence() }), 'a|b');
	});

	it('maps presence track kinds to labels', () => {
		assert.equal(presenceKindLabel('broadcast'), adminStrings.presenceKindBroadcast);
		assert.equal(presenceKindLabel('clip'), adminStrings.presenceKindClip);
		assert.equal(presenceKindLabel('chapter'), adminStrings.presenceKindChapter);
	});
});

describe('admin users subscription presentation', () => {
	it('returns the status text for each summary state', () => {
		assert.equal(subscriptionStatusLabel(null), adminStrings.usersStatusNone);
		assert.equal(
			subscriptionStatusLabel(summary({ blocked: true })),
			adminStrings.usersStatusBlocked
		);
		assert.equal(
			subscriptionStatusLabel(summary({ revoked: true })),
			adminStrings.usersStatusRevoked
		);
		assert.equal(
			subscriptionStatusLabel(summary({ isLifetime: true })),
			adminStrings.usersStatusLifetime
		);
		assert.equal(
			subscriptionStatusLabel(summary({ active: true, daysLeft: 7 })),
			adminStrings.usersStatusExpiring
		);
		assert.equal(
			subscriptionStatusLabel(summary({ active: true, daysLeft: 8 })),
			adminStrings.usersStatusActive
		);
		assert.equal(
			subscriptionStatusLabel(summary({ active: true, daysLeft: 0 })),
			adminStrings.usersStatusActive
		);
		assert.equal(subscriptionStatusLabel(summary()), adminStrings.usersStatusNone);
	});

	it('maps status classes from the same precedence as the labels', () => {
		assert.match(subscriptionStatusClass(summary({ blocked: true })), /destructive/);
		assert.match(subscriptionStatusClass(summary({ revoked: true })), /warning/);
		assert.match(subscriptionStatusClass(summary({ isLifetime: true })), /warning/);
		assert.match(subscriptionStatusClass(summary({ active: true, daysLeft: 7 })), /warning/);
		assert.match(subscriptionStatusClass(summary({ active: true, daysLeft: 30 })), /success/);
		assert.match(subscriptionStatusClass(null), /muted/);
	});

	it('builds the "now" subscription label for every branch', () => {
		assert.equal(currentSubscriptionLabel(null), adminStrings.usersNoData);
		assert.equal(
			currentSubscriptionLabel(summary({ blocked: true })),
			adminStrings.usersStatusBlocked
		);
		assert.equal(
			currentSubscriptionLabel(summary({ revoked: true, revokedDaysLeft: 5 })),
			adminStrings.usersRevokedRemainingPrefix + '5 ' + pluralDays(5)
		);
		assert.equal(
			currentSubscriptionLabel(summary({ revoked: true })),
			adminStrings.usersStatusRevoked
		);
		assert.equal(
			currentSubscriptionLabel(summary({ isLifetime: true })),
			adminStrings.usersStatusLifetime
		);
		const expires = new Date('2027-01-12T10:00:00Z');
		assert.equal(
			currentSubscriptionLabel(
				summary({
					active: true,
					expiresAt: expires,
					telegramActive: true,
					discordActive: true
				})
			),
			adminStrings.usersUntilPrefix + '12 января 2027' + ' + Telegram + Discord'
		);
		assert.equal(
			currentSubscriptionLabel(summary({ active: true, expiresAt: expires })),
			adminStrings.usersUntilPrefix + '12 января 2027'
		);
		assert.equal(
			currentSubscriptionLabel(summary({ active: true, telegramActive: true })),
			adminStrings.usersActiveViaPrefix + 'Telegram'
		);
		assert.equal(currentSubscriptionLabel(summary()), adminStrings.usersNoActiveSub);
	});

	it('builds the expiry label for every branch', () => {
		assert.equal(expiryLabel(null), adminStrings.usersNotGranted);
		assert.equal(expiryLabel(summary({ blocked: true })), adminStrings.usersBlockedByAdmin);
		assert.equal(
			expiryLabel(summary({ revoked: true, revokedDaysLeft: 3 })),
			adminStrings.usersRevokedRemainingPrefix + '3 ' + pluralDays(3)
		);
		assert.equal(expiryLabel(summary({ isLifetime: true })), adminStrings.usersUnlimited);
		const expires = new Date('2027-01-12T10:00:00Z');
		assert.equal(
			expiryLabel(summary({ expiresAt: expires, daysLeft: 20 })),
			adminStrings.usersUntilPrefix + '12 января 2027' + ' · 20 ' + pluralDays(20)
		);
		assert.equal(
			expiryLabel(summary({ expiresAt: expires })),
			adminStrings.usersUntilPrefix + '12 января 2027'
		);
		assert.equal(expiryLabel(summary({ boostyActive: true })), adminStrings.usersBoostyActive);
		assert.equal(expiryLabel(summary()), adminStrings.usersNotGranted);
	});

	it('formats money in the Russian locale', () => {
		assert.equal(formatMoney(1234), (1234).toLocaleString('ru-RU'));
		assert.equal(formatMoney(0), (0).toLocaleString('ru-RU'));
	});
});

describe('admin users event labels', () => {
	it('labels subscription events and their meta', () => {
		assert.equal(
			eventLabel(event({ type: 'grant', days: 30 })),
			adminStrings.usersEventDaysGrantedPrefix + '30 ' + pluralDays(30)
		);
		assert.equal(
			eventLabel(event({ type: 'grant', afterLifetime: true })),
			adminStrings.usersEventLifetimeGranted
		);
		assert.equal(
			eventLabel(event({ type: 'donation', amountRub: 1000 })),
			adminStrings.usersEventDonation + ' · ' + (1000).toLocaleString('ru-RU') + ' ₽'
		);
		assert.equal(
			eventLabel(event({ type: 'adjust', days: 5 })),
			adminStrings.usersEventAdjustSubPrefix + '+5 ' + pluralDays(5) + ')'
		);
		assert.equal(
			eventLabel(event({ type: 'adjust', days: -3 })),
			adminStrings.usersEventAdjustSubPrefix + '-3 ' + pluralDays(3) + ')'
		);
		assert.equal(
			eventLabel(event({ type: 'donation_adjust', amountRub: -500 })),
			adminStrings.usersEventAdjustDonationPrefix + '-500 ₽)'
		);
		assert.equal(
			eventLabel(event({ type: 'source_activate', source: 'telegram' })),
			adminStrings.usersEventTgVerified
		);
		assert.equal(
			eventLabel(event({ type: 'source_deactivate', source: 'discord' })),
			adminStrings.usersEventDiscordRemoved
		);
		assert.equal(eventLabel(event({ type: 'price_recalc' })), adminStrings.usersEventPriceRecalc);
		assert.equal(eventLabel(event({ type: 'mystery' })), 'mystery');
	});

	it('builds event meta from amount, note or source', () => {
		assert.equal(
			eventMeta(event({ amountRub: 1000, pricePerDay: 7, days: 30 })),
			(1000).toLocaleString('ru-RU') +
				' ₽ · 7' +
				adminStrings.analyticsPerDayUnit +
				' · 30 ' +
				pluralDays(30)
		);
		assert.equal(eventMeta(event({ note: 'ручная правка' })), 'ручная правка');
		assert.equal(eventMeta(event({ source: 'manual' })), adminStrings.usersEventManual);
		assert.equal(eventMeta(event({ source: 'telegram' })), 'telegram');
	});
});

describe('admin users grant previews', () => {
	it('converts days or an amount to whole subscription days', () => {
		assert.equal(grantDaysValue('days', 1000, 30.9, 7), 30);
		assert.equal(grantDaysValue('days', 1000, -5, 7), 0);
		assert.equal(grantDaysValue('amount', 1000, 30, 7), 142);
		assert.equal(grantDaysValue('lifetime', 1000, 30, 7), 30);
		assert.equal(grantRemainder(1000, 142, 7), 6);
		assert.equal(grantRemainder(100, 142, 7), 0);
	});

	it('extends from the later of now and the current expiry', () => {
		const now = new Date('2026-12-24T10:00:00Z');
		const extended = grantPreview({
			mode: 'days',
			amount: 1000,
			days: 10,
			price: 7,
			currentExpiresAt: new Date('2026-12-31T10:00:00Z'),
			now
		});
		assert.equal(extended.days, 10);
		assert.equal(extended.newExpiresAt?.toISOString(), '2027-01-10T10:00:00.000Z');
		const fromNow = grantPreview({
			mode: 'days',
			amount: 1000,
			days: 10,
			price: 7,
			currentExpiresAt: new Date('2026-12-01T10:00:00Z'),
			now
		});
		assert.equal(fromNow.newExpiresAt?.toISOString(), '2027-01-03T10:00:00.000Z');
		const lifetime = grantPreview({
			mode: 'lifetime',
			amount: 1000,
			days: 10,
			price: 7,
			currentExpiresAt: null,
			now
		});
		assert.equal(lifetime.newExpiresAt, null);
		assert.equal(lifetime.days, 10);
	});

	it('builds the matching submit label', () => {
		assert.equal(grantSubmitLabel('lifetime', 30), adminStrings.usersGrantLifetimeBtn);
		assert.equal(
			grantSubmitLabel('amount', 142),
			adminStrings.usersGrantAmountBtnPrefix + '142 ' + pluralDays(142)
		);
		assert.equal(
			grantSubmitLabel('days', 30),
			adminStrings.usersGrantDaysBtnPrefix + '30 ' + pluralDays(30)
		);
	});
});

describe('admin users badges and query helpers', () => {
	it('maps role badges and timecode badges', () => {
		assert.equal(roleBadgeLabel('admin'), adminStrings.usersAdminBadge);
		assert.equal(roleBadgeLabel('author'), adminStrings.usersRoleAuthor);
		assert.equal(roleBadgeLabel('user'), '');
		assert.match(roleBadgeClass('admin'), /violet/);
		assert.match(roleBadgeClass('author'), /info/);
		assert.equal(roleBadgeClass('user'), '');
		assert.deepEqual(timecodeBadge('whitelist'), {
			label: 'Таймкоды: WL',
			class: 'border-success-500/25 bg-success-500/10 text-success-700 dark:text-success-300'
		});
		assert.equal(timecodeBadge('blacklist')?.label, 'Таймкоды: ЧС');
		assert.equal(timecodeBadge('default'), null);
	});

	it('rewrites one query param and keeps the rest', () => {
		assert.equal(
			withUsersQuery('?q=анна&page=3&user=u1', { subscription: 'expiring', page: null }),
			'q=%D0%B0%D0%BD%D0%BD%D0%B0&user=u1&subscription=expiring'
		);
		assert.equal(withUsersQuery('', { user: 'u1' }), 'user=u1');
		assert.equal(withUsersQuery('?user=u1', { user: null }), '');
		assert.equal(withUsersQuery('?online=1&page=2', { online: null, page: null }), '');
	});

	it('builds the filter form query without empty fields or page', () => {
		const form = new FormData();
		form.set('q', 'анна');
		form.set('role', '');
		form.set('subscription', 'all');
		form.set('page', '4');
		form.set('user', 'u1');
		assert.equal(
			buildFilterFormQuery(form, 25),
			'q=%D0%B0%D0%BD%D0%BD%D0%B0&subscription=all&user=u1'
		);
		assert.equal(
			buildFilterFormQuery(form, 50),
			'q=%D0%B0%D0%BD%D0%BD%D0%B0&subscription=all&user=u1&pageSize=50'
		);
	});
});
