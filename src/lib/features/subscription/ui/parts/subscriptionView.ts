import { pluralDays } from '$lib/entities/subscription';
import { strings } from '$lib/shared/constants';
import { formatMoscowDateLong, formatMoscowDateTime } from '$lib/shared/lib/utils';

/** Structural DTOs for the subscription page parts; the page passes server data directly. */
export interface SubscriptionSummaryView {
	active: boolean;
	isLifetime: boolean;
	blocked: boolean;
	blockedReason: string | null;
	revoked: boolean;
	revokedDaysLeft: number | null;
	expiresAt: Date | string | null;
	expiredAt: Date | string | null;
	daysLeft: number | null;
	boostyActive: boolean;
	telegramActive: boolean;
	discordActive: boolean;
	telegramCheckedAt: Date | string | null;
	discordCheckedAt: Date | string | null;
}

export interface SubscriptionEventView {
	id: string;
	type: string;
	source: string;
	days: number | null;
	amountRub: number | null;
	pricePerDay: number | null;
	afterLifetime: boolean | null;
	note: string | null;
	createdAt: Date | string;
}

export interface SubscriptionDonationsView {
	totalRub: number;
	donationsCount: number;
	lastDonationAt: Date | string | null;
}

export interface SubscriptionPriceNoticeView {
	id: string;
	oldPrice: number;
	newPrice: number;
	scope: string;
}

export interface SubscriptionAccountView {
	accountId: string;
	username: string | null;
}

export interface SubscriptionLedgerFilters {
	query: string;
	sort: string;
	period: string;
	source: string;
}

export interface SubscriptionFilterOption {
	value: string;
	label: string;
}

export const DONATION_SORT_OPTIONS: SubscriptionFilterOption[] = [
	{ value: 'new', label: strings.subscription.sortNew },
	{ value: 'old', label: strings.subscription.sortOld },
	{ value: 'amount_desc', label: strings.subscription.sortAmountDesc },
	{ value: 'amount_asc', label: strings.subscription.sortAmountAsc }
];

export const DONATION_SOURCE_OPTIONS: SubscriptionFilterOption[] = [
	{ value: 'all', label: strings.subscription.sourceAll },
	{ value: 'sber', label: strings.subscription.sourceSber },
	{ value: 'manual', label: strings.subscription.sourceManual },
	{ value: 'ton', label: strings.subscription.sourceTon },
	{ value: 'stars', label: 'Telegram Stars' },
	{ value: 'boosty', label: 'Boosty' }
];

export const HISTORY_SORT_OPTIONS: SubscriptionFilterOption[] = [
	{ value: 'new', label: strings.subscription.sortNew },
	{ value: 'old', label: strings.subscription.sortOld }
];

export const HISTORY_SOURCE_OPTIONS: SubscriptionFilterOption[] = [
	{ value: 'all', label: strings.subscription.sourceAll },
	{ value: 'sber', label: strings.subscription.sourceSber },
	{ value: 'manual', label: strings.subscription.sourceManual },
	{ value: 'ton', label: strings.subscription.sourceTon },
	{ value: 'stars', label: 'Telegram Stars' },
	{ value: 'boosty', label: 'Boosty' },
	{ value: 'telegram', label: 'Telegram' },
	{ value: 'discord', label: 'Discord' },
	{ value: 'balance', label: strings.subscription.sourceBalance }
];

/** Latest successful source check across Telegram and Discord, in epoch milliseconds. */
export function latestSourceCheck(
	summary: Pick<SubscriptionSummaryView, 'telegramCheckedAt' | 'discordCheckedAt'>
): number | null {
	return (
		[summary.telegramCheckedAt, summary.discordCheckedAt]
			.filter(Boolean)
			.map((value) => new Date(value as Date | string).getTime())
			.sort((a, b) => b - a)[0] ?? null
	);
}

export function subscriptionStatusTitle(
	summary: Pick<SubscriptionSummaryView, 'blocked' | 'revoked' | 'isLifetime' | 'active'>
): string {
	return summary.blocked
		? strings.subscription.statusBlocked
		: summary.revoked
			? strings.subscription.statusRevoked
			: summary.isLifetime
				? strings.subscription.statusLifetime
				: summary.active
					? strings.subscription.statusActive
					: strings.subscription.statusInactive;
}

export function subscriptionStatusText(
	summary: SubscriptionSummaryView,
	lastExpiresAt: Date | string | null
): string {
	const lastExpiredAt = summary.expiredAt ?? lastExpiresAt;
	return summary.blocked
		? summary.blockedReason || strings.subscription.statusBlockedTextFallback
		: summary.revoked
			? summary.revokedDaysLeft != null
				? strings.subscription.statusRevokedWithDays(
						summary.revokedDaysLeft,
						pluralDays(summary.revokedDaysLeft)
					)
				: strings.subscription.statusRevokedNoDays
			: summary.isLifetime
				? strings.subscription.statusLifetimeText
				: summary.expiresAt
					? strings.subscription.statusAdminUntil(formatMoscowDateLong(summary.expiresAt)) +
						(summary.daysLeft != null
							? strings.subscription.statusDaysLeftSuffix(
									summary.daysLeft,
									pluralDays(summary.daysLeft)
								)
							: '')
					: lastExpiredAt
						? strings.subscription.statusExpiredAt(formatMoscowDateTime(lastExpiredAt))
						: summary.boostyActive
							? strings.subscription.statusBoostyActive
							: strings.subscription.statusInactiveHint;
}

export function subscriptionEventLabel(event: SubscriptionEventView): string {
	switch (event.type) {
		case 'grant':
			return event.afterLifetime
				? strings.subscription.eventGrantLifetime
				: strings.subscription.eventGrantDays(event.days ?? 0, pluralDays(event.days ?? 0));
		case 'donation':
			return (
				strings.subscription.eventDonation +
				(event.amountRub ? ' · ' + event.amountRub.toLocaleString('ru-RU') + ' ₽' : '')
			);
		case 'balance_charge':
			return (
				strings.subscription.eventBalanceCharge +
				(event.amountRub ? ' · ' + event.amountRub.toLocaleString('ru-RU') + ' ₽' : '')
			);
		case 'balance_credit':
			return (
				strings.subscription.eventBalanceCredit +
				(event.amountRub ? ' · ' + event.amountRub.toLocaleString('ru-RU') + ' ₽' : '')
			);
		case 'revoke':
			return strings.subscription.eventRevoke;
		case 'restore':
			return strings.subscription.eventRestore;
		case 'set_expiry':
			return strings.subscription.eventSetExpiry;
		case 'block':
			return strings.subscription.eventBlock;
		case 'unblock':
			return strings.subscription.eventUnblock;
		case 'source_activate':
			return event.source === 'telegram'
				? strings.subscription.eventSourceActivateTg
				: strings.subscription.eventSourceActivateDc;
		case 'source_deactivate':
			return event.source === 'telegram'
				? strings.subscription.eventSourceDeactivateTg
				: strings.subscription.eventSourceDeactivateDc;
		case 'price_recalc':
			return strings.subscription.eventPriceRecalc;
		default:
			return event.type;
	}
}

export function inSubscriptionPeriod(
	value: Date | string,
	period: string,
	now = Date.now()
): boolean {
	if (period === 'all') return true;
	return new Date(value).getTime() >= now - Number(period) * 86400000;
}

/** Filters donation events with the same rules as the «Все донаты» modal. */
export function filterDonationEvents<T extends SubscriptionEventView>(
	events: readonly T[],
	filters: SubscriptionLedgerFilters,
	now = Date.now()
): T[] {
	const query = filters.query.trim().toLowerCase();
	return events
		.filter((event) => event.type === 'donation')
		.filter((event) => {
			if (!inSubscriptionPeriod(event.createdAt, filters.period, now)) return false;
			if (filters.source !== 'all' && event.source !== filters.source) return false;
			return (
				!query ||
				[event.note, String(event.amountRub)]
					.filter((value): value is string => Boolean(value))
					.some((value) => value.toLowerCase().includes(query))
			);
		})
		.sort((a, b) => {
			if (filters.sort === 'old')
				return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
			if (filters.sort === 'amount_desc') return (b.amountRub ?? 0) - (a.amountRub ?? 0);
			if (filters.sort === 'amount_asc') return (a.amountRub ?? 0) - (b.amountRub ?? 0);
			return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
		});
}

/** Filters subscription history with the same rules as the «Вся история» modal. */
export function filterHistoryEvents<T extends SubscriptionEventView>(
	events: readonly T[],
	filters: SubscriptionLedgerFilters,
	now = Date.now()
): T[] {
	const query = filters.query.trim().toLowerCase();
	return events
		.filter((event) => {
			if (!inSubscriptionPeriod(event.createdAt, filters.period, now)) return false;
			if (filters.source !== 'all' && event.source !== filters.source) return false;
			return (
				!query ||
				[subscriptionEventLabel(event), event.note, event.source]
					.filter((value): value is string => Boolean(value))
					.some((value) => value.toLowerCase().includes(query))
			);
		})
		.sort((a, b) =>
			filters.sort === 'old'
				? new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
				: new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
		);
}
