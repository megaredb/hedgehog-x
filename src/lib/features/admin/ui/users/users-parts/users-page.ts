import { adminStrings } from '$lib/shared/constants';
import { computeManualExpiry, daysFromAmount, pluralDays } from '$lib/entities/subscription';
import { formatMoscowDateLong } from '$lib/shared/lib/utils';
import type { PresenceTrackKind, PresenceUserState } from '$lib/shared/lib/presence';
import type { AdminUsersPageData } from '$lib/server/admin-users-page';

/** Row shape of the admin users list (load data, not a copy of the SQL schema). */
export type UserRow = AdminUsersPageData['users'][number];
export type UserSubscription = NonNullable<UserRow['subscription']>;
export type UserEvent = AdminUsersPageData['selectedEvents'][number];
export type UserDonation = AdminUsersPageData['selectedDonations'][number];
export type UsersFilters = AdminUsersPageData['filters'];
export type SubscriptionCounts = AdminUsersPageData['subscriptionCounts'];
export type SubscriptionConfig = AdminUsersPageData['subscriptionConfig'];

export type SubscriptionFilter = 'all' | 'active' | 'expiring' | 'lifetime' | 'none' | 'blocked';
export type GrantMode = 'days' | 'amount' | 'lifetime';
export type AdjustSubMode = 'delta_days' | 'exact_date' | 'clear';
export type RoleValue = 'admin' | 'user';

/** Callbacks of the user row; the page container owns state and navigation. */
export interface AdminUserHandlers {
	onGrant: (user: UserRow) => void;
	onOpenDetails: (userId: string) => void;
	onAdjust: (user: UserRow) => void;
	onRoleChange: (user: UserRow, role: RoleValue) => void;
	onMakeAuthor: (user: UserRow) => void;
	onSetProfile: (user: UserRow, type: 'developer' | 'translator', remove: boolean) => void;
	onSetTimecodeAccess: (user: UserRow, access: 'default' | 'whitelist' | 'blacklist') => void;
	onNotify: (user: UserRow) => void;
}

export const ROLE_LABELS: Record<string, string> = {
	all: adminStrings.usersRoleAll,
	user: adminStrings.usersRoleUsers,
	admin: adminStrings.usersRoleAdmins,
	author: adminStrings.usersRoleAuthor
};

export const PROVIDER_LABELS: Record<string, string> = {
	'telegram-oidc': 'Telegram',
	discord: 'Discord'
};

export const SORT_LABELS: Record<string, string> = {
	newest: adminStrings.usersSortNewest,
	oldest: adminStrings.usersSortOldest,
	name: adminStrings.usersSortName,
	role: adminStrings.usersSortRole
};

export function providerLabel(provider: string): string {
	return PROVIDER_LABELS[provider] ?? provider;
}

export function providerOptions(providers: string[]): Array<{ value: string; label: string }> {
	return [
		{ value: 'all', label: adminStrings.analyticsSourceAll },
		...providers.map((provider) => ({ value: provider, label: providerLabel(provider) }))
	];
}

/** Two providers fit as segmented radio tabs; more options fall back to a select. */
export function useProviderTabs(options: Array<{ value: string }>): boolean {
	return options.length < 3;
}

export interface SubscriptionTab {
	value: SubscriptionFilter;
	label: string;
	count: number;
}

export function subscriptionTabs(counts: SubscriptionCounts, baseCount: number): SubscriptionTab[] {
	return [
		{ value: 'all', label: adminStrings.usersFilterAll, count: baseCount },
		{ value: 'active', label: adminStrings.usersFilterActive, count: counts.active },
		{ value: 'expiring', label: adminStrings.usersFilterExpiring, count: counts.expiring },
		{ value: 'lifetime', label: adminStrings.usersFilterLifetime, count: counts.lifetime },
		{
			value: 'none',
			label: adminStrings.usersFilterNone,
			count: Math.max(0, baseCount - counts.active)
		},
		{ value: 'blocked', label: adminStrings.usersFilterBlocked, count: counts.blocked }
	];
}

export function parseSubscriptionFilter(value: string | null | undefined): SubscriptionFilter {
	return subscriptionTabs({ active: 0, boosty: 0, expiring: 0, lifetime: 0, blocked: 0 }, 0).some(
		(tab) => tab.value === value
	)
		? (value as SubscriptionFilter)
		: 'all';
}

/** Filters hide the online summary / subscription KPI row until reset. */
export function hasActiveFilters(filters: UsersFilters, currentPage: number): boolean {
	return Boolean(
		filters.q ||
		filters.role !== 'all' ||
		filters.provider !== 'all' ||
		filters.subscription !== 'all' ||
		filters.online ||
		currentPage > 1
	);
}

export function formatMoney(value: number): string {
	return Number(value || 0).toLocaleString('ru-RU');
}

/** Stable signature of the online set; used to reload the online-only SQL page. */
export function onlineSignature(users: Record<string, PresenceUserState>): string {
	return Object.keys(users).sort().join('|');
}

export function presenceKindLabel(kind: PresenceTrackKind): string {
	if (kind === 'broadcast') return adminStrings.presenceKindBroadcast;
	if (kind === 'clip') return adminStrings.presenceKindClip;
	return adminStrings.presenceKindChapter;
}

export function subscriptionStatusLabel(summary: UserSubscription | null | undefined): string {
	if (!summary) return adminStrings.usersStatusNone;
	if (summary.blocked) return adminStrings.usersStatusBlocked;
	if (summary.revoked) return adminStrings.usersStatusRevoked;
	if (summary.isLifetime) return adminStrings.usersStatusLifetime;
	if (summary.active) {
		if (summary.daysLeft != null && summary.daysLeft > 0 && summary.daysLeft <= 7)
			return adminStrings.usersStatusExpiring;
		return adminStrings.usersStatusActive;
	}
	return adminStrings.usersStatusNone;
}

export function subscriptionStatusClass(summary: UserSubscription | null | undefined): string {
	if (summary?.blocked) return 'border-destructive/30 bg-destructive/10 text-destructive';
	if (summary?.revoked)
		return 'border-warning-500/30 bg-warning-500/10 text-warning-700 dark:text-warning-300';
	if (summary?.isLifetime)
		return 'border-warning-500/30 bg-warning-500/10 text-warning-700 dark:text-warning-300';
	if (summary?.active && summary.daysLeft != null && summary.daysLeft <= 7)
		return 'border-warning-500/30 bg-warning-500/10 text-warning-700 dark:text-warning-300';
	if (summary?.active)
		return 'border-success-500/30 bg-success-500/10 text-success-700 dark:text-success-300';
	return 'border-border bg-muted text-muted-foreground';
}

export function currentSubscriptionLabel(summary: UserSubscription | null | undefined): string {
	if (!summary) return adminStrings.usersNoData;
	if (summary.blocked) return adminStrings.usersStatusBlocked;
	if (summary.revoked)
		return summary.revokedDaysLeft != null
			? adminStrings.usersRevokedRemainingPrefix +
					summary.revokedDaysLeft +
					' ' +
					pluralDays(summary.revokedDaysLeft)
			: adminStrings.usersStatusRevoked;
	if (summary.isLifetime) return adminStrings.usersStatusLifetime;
	const sources = [
		summary.telegramActive ? 'Telegram' : null,
		summary.discordActive ? 'Discord' : null
	].filter((source): source is string => Boolean(source));
	if (summary.expiresAt) {
		return (
			adminStrings.usersUntilPrefix +
			formatMoscowDateLong(summary.expiresAt) +
			(sources.length ? ' + ' + sources.join(' + ') : '')
		);
	}
	if (sources.length) return adminStrings.usersActiveViaPrefix + sources.join(' + ');
	return adminStrings.usersNoActiveSub;
}

export function expiryLabel(summary: UserSubscription | null | undefined): string {
	if (!summary) return adminStrings.usersNotGranted;
	if (summary.blocked) return adminStrings.usersBlockedByAdmin;
	if (summary.revoked)
		return summary.revokedDaysLeft != null
			? adminStrings.usersRevokedRemainingPrefix +
					summary.revokedDaysLeft +
					' ' +
					pluralDays(summary.revokedDaysLeft)
			: adminStrings.usersStatusRevoked;
	if (summary.isLifetime) return adminStrings.usersUnlimited;
	if (summary.expiresAt) {
		const days = summary.daysLeft;
		return days != null
			? adminStrings.usersUntilPrefix +
					formatMoscowDateLong(summary.expiresAt) +
					' · ' +
					days +
					' ' +
					pluralDays(days)
			: adminStrings.usersUntilPrefix + formatMoscowDateLong(summary.expiresAt);
	}
	if (summary.boostyActive) return adminStrings.usersBoostyActive;
	return adminStrings.usersNotGranted;
}

export function eventLabel(event: UserEvent): string {
	switch (event.type) {
		case 'grant':
			return event.afterLifetime
				? adminStrings.usersEventLifetimeGranted
				: adminStrings.usersEventDaysGrantedPrefix +
						(event.days ?? 0) +
						' ' +
						pluralDays(event.days ?? 0);
		case 'donation':
			return (
				adminStrings.usersEventDonation +
				(event.amountRub ? ' · ' + event.amountRub.toLocaleString('ru-RU') + ' ₽' : '')
			);
		case 'revoke':
			return adminStrings.usersEventRevoke;
		case 'restore':
			return adminStrings.usersEventRestore;
		case 'set_expiry':
			return adminStrings.usersEventSetExpiry;
		case 'adjust': {
			const d = event.days ?? 0;
			return `${adminStrings.usersEventAdjustSubPrefix}${d > 0 ? '+' : ''}${d} ${pluralDays(Math.abs(d))})`;
		}
		case 'donation_adjust': {
			const amt = event.amountRub ?? 0;
			return `${adminStrings.usersEventAdjustDonationPrefix}${amt > 0 ? '+' : ''}${amt.toLocaleString('ru-RU')} ₽)`;
		}
		case 'block':
			return adminStrings.usersEventBlock;
		case 'unblock':
			return adminStrings.usersEventUnblock;
		case 'source_activate':
			return event.source === 'telegram'
				? adminStrings.usersEventTgVerified
				: adminStrings.usersEventDiscordVerified;
		case 'source_deactivate':
			return event.source === 'telegram'
				? adminStrings.usersEventTgRemoved
				: adminStrings.usersEventDiscordRemoved;
		case 'price_recalc':
			return adminStrings.usersEventPriceRecalc;
		default:
			return event.type;
	}
}

export function eventMeta(event: UserEvent): string {
	if (event.amountRub) {
		const parts = [formatMoney(event.amountRub) + ' ₽'];
		if (event.pricePerDay != null) parts.push(event.pricePerDay + adminStrings.analyticsPerDayUnit);
		if (event.days != null) parts.push(event.days + ' ' + pluralDays(event.days));
		return parts.join(' · ');
	}
	if (event.note) return event.note;
	if (event.source === 'manual') return adminStrings.usersEventManual;
	return event.source;
}

export function grantDaysValue(
	mode: GrantMode,
	amount: number,
	days: number,
	price: number
): number {
	return mode === 'amount' ? daysFromAmount(amount, price) : Math.max(0, Math.floor(days));
}

export function grantRemainder(amount: number, daysValue: number, price: number): number {
	return Math.max(0, amount - daysValue * price);
}

export interface GrantPreview {
	days: number;
	remainder: number;
	newExpiresAt: Date | null;
}

/** What the grant dialog shows after choosing days / rubles / lifetime. */
export function grantPreview(input: {
	mode: GrantMode;
	amount: number;
	days: number;
	price: number;
	currentExpiresAt: Date | null;
	now?: Date;
}): GrantPreview {
	const days = grantDaysValue(input.mode, input.amount, input.days, input.price);
	return {
		days,
		remainder: grantRemainder(input.amount, days, input.price),
		newExpiresAt:
			input.mode === 'lifetime'
				? null
				: computeManualExpiry(input.currentExpiresAt, days, input.now ?? new Date())
	};
}

export function grantSubmitLabel(mode: GrantMode, daysValue: number): string {
	if (mode === 'lifetime') return adminStrings.usersGrantLifetimeBtn;
	const prefix =
		mode === 'amount'
			? adminStrings.usersGrantAmountBtnPrefix
			: adminStrings.usersGrantDaysBtnPrefix;
	return prefix + daysValue + ' ' + pluralDays(daysValue);
}

/** Role pill classes: admin is violet, author repeats the shared author badge. */
export function roleBadgeClass(role: string): string {
	if (role === 'admin')
		return 'border-violet-500/20 bg-violet-500/10 text-violet-700 dark:text-violet-300';
	if (role === 'author')
		return 'border-info-500/20 bg-info-500/10 text-info-700 dark:text-info-300';
	return '';
}

export function roleBadgeLabel(role: string): string {
	if (role === 'admin') return adminStrings.usersAdminBadge;
	if (role === 'author') return adminStrings.usersRoleAuthor;
	return '';
}

export function timecodeBadge(
	access: string | null | undefined
): { label: string; class: string } | null {
	if (access === 'whitelist')
		return {
			label: 'Таймкоды: WL',
			class: 'border-success-500/25 bg-success-500/10 text-success-700 dark:text-success-300'
		};
	if (access === 'blacklist')
		return {
			label: 'Таймкоды: ЧС',
			class: 'border-destructive/25 bg-destructive/10 text-destructive'
		};
	return null;
}

/** Replaces a single query param and drops page when the filter set changes. */
export function withUsersQuery(
	search: string,
	changes: Record<string, string | null | undefined>
): string {
	const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
	for (const [key, value] of Object.entries(changes)) {
		if (value === null || value === undefined) params.delete(key);
		else params.set(key, value);
	}
	return params.toString();
}

/** Query of the GET filter form: empty fields and the page number are omitted. */
export function buildFilterFormQuery(form: FormData, pageSize: number): string {
	const params = new URLSearchParams();
	for (const [key, value] of form.entries()) {
		if (typeof value === 'string' && value && key !== 'page') params.set(key, value);
	}
	if (pageSize !== 25) params.set('pageSize', String(pageSize));
	return params.toString();
}

/** Shared callout styles for user/admin dialogs (single source instead of per-file copies). */
export const USERS_WARNING_BOX_CLASS =
	'flex gap-2 rounded-lg border border-warning-500/30 bg-warning-500/10 p-2.5 text-xs text-warning-800 dark:text-warning-200';
export const USERS_ERROR_BOX_CLASS =
	'rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive';
export const USERS_FIELD_LABEL_CLASS = 'block space-y-1.5 text-xs font-medium';
