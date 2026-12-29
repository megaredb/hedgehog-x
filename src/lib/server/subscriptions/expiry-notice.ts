import { pluralDays } from '$lib/entities/subscription';
import { formatMoscowDateLong } from '$lib/shared/lib/utils';

export const SUBSCRIPTION_EXPIRY_NOTICE_DAYS = 3;
/** How long after expiry a missed tick may still deliver the post-expiry notice. */
export const SUBSCRIPTION_EXPIRY_AFTER_WINDOW_DAYS = 7;
const DAY_MS = 86_400_000;

export type SubscriptionExpiryNoticePhase = 'before' | 'after';

export interface SubscriptionExpiryNotice {
	phase: SubscriptionExpiryNoticePhase;
	dedupeKey: string;
	title: string;
	body: string;
	href: string;
	expiresAt: Date;
}

export interface SubscriptionExpiryEligibility {
	manualExpiresAt: Date | null;
	isLifetime: boolean;
	blocked: boolean;
	revoked: boolean;
	hasActiveSource: boolean;
	preferenceEnabled: boolean;
}

export function subscriptionExpiryDedupeKey(
	phase: SubscriptionExpiryNoticePhase,
	expiresAt: Date
): string {
	return 'subscription-expiry:' + phase + ':' + expiresAt.getTime();
}

/**
 * Builds the in-app/push/Telegram copy for one expiry cycle. The dedupe key is
 * pinned to the exact expiry timestamp, so renewing a subscription starts a new
 * cycle while parallel ticks cannot send the same notice twice.
 */
export function buildSubscriptionExpiryNotice(
	expiresAt: Date,
	now: Date
): SubscriptionExpiryNotice | null {
	const remainingMs = expiresAt.getTime() - now.getTime();
	if (remainingMs > SUBSCRIPTION_EXPIRY_NOTICE_DAYS * DAY_MS) return null;
	if (remainingMs > 0) {
		const daysLeft = Math.ceil(remainingMs / DAY_MS);
		return {
			phase: 'before',
			dedupeKey: subscriptionExpiryDedupeKey('before', expiresAt),
			title: `Подписка Premium истекает через ${daysLeft} ${pluralDays(daysLeft)}`,
			body: `Дата окончания — ${formatMoscowDateLong(expiresAt)}. Продлите подписку заранее, чтобы сохранить доступ к трансляциям и чату.`,
			href: '/subscription',
			expiresAt
		};
	}
	if (remainingMs < -SUBSCRIPTION_EXPIRY_AFTER_WINDOW_DAYS * DAY_MS) return null;
	return {
		phase: 'after',
		dedupeKey: subscriptionExpiryDedupeKey('after', expiresAt),
		title: 'Подписка Premium истекла',
		body: `Срок действия подписки закончился ${formatMoscowDateLong(expiresAt)}. Продлите её, чтобы снова получить доступ к трансляциям и чату.`,
		href: '/subscription',
		expiresAt
	};
}

/** Applies subscription state and the account-wide switch before building the notice. */
export function resolveSubscriptionExpiryNotice(
	input: SubscriptionExpiryEligibility,
	now: Date
): SubscriptionExpiryNotice | null {
	if (!input.preferenceEnabled) return null;
	if (!input.manualExpiresAt) return null;
	if (input.isLifetime || input.blocked || input.revoked) return null;
	if (input.hasActiveSource) return null;
	return buildSubscriptionExpiryNotice(input.manualExpiresAt, now);
}
