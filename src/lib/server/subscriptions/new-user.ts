import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { subscriptionSettings } from '$lib/server/db/schema';
import { grantManual } from '$lib/server/subscriptions/entitlement';
import { getSubscriptionPricePerDay } from '$lib/server/subscriptions/pricing';

export const AUTO_GRANT_MIN_DAYS = 1;
export const AUTO_GRANT_MAX_DAYS = 36_500;
export const DEFAULT_AUTO_GRANT_DAYS = 1;

export interface NewUserGrantSettings {
	enabled: boolean;
	days: number;
}

function normalizeDays(value: unknown): number {
	const parsed = Math.floor(Number(value));
	if (!Number.isFinite(parsed)) return DEFAULT_AUTO_GRANT_DAYS;
	return Math.min(AUTO_GRANT_MAX_DAYS, Math.max(AUTO_GRANT_MIN_DAYS, parsed));
}

export function normalizeNewUserGrantSettings(value: {
	enabled?: unknown;
	days?: unknown;
}): NewUserGrantSettings {
	return {
		enabled: value.enabled === true,
		days: normalizeDays(value.days)
	};
}

export async function getNewUserGrantSettings(): Promise<NewUserGrantSettings> {
	const [row] = await db
		.select({
			enabled: subscriptionSettings.autoGrantNewUsers,
			days: subscriptionSettings.autoGrantDays
		})
		.from(subscriptionSettings)
		.where(eq(subscriptionSettings.id, 'default'))
		.limit(1);
	return row
		? normalizeNewUserGrantSettings({ enabled: row.enabled, days: row.days })
		: { enabled: false, days: DEFAULT_AUTO_GRANT_DAYS };
}

export async function saveNewUserGrantSettings(input: {
	enabled: boolean;
	days: number;
	adminUserId: string;
}): Promise<NewUserGrantSettings> {
	const settings = normalizeNewUserGrantSettings(input);
	await db
		.insert(subscriptionSettings)
		.values({
			id: 'default',
			autoGrantNewUsers: settings.enabled,
			autoGrantDays: settings.days,
			updatedBy: input.adminUserId
		})
		.onConflictDoUpdate({
			target: subscriptionSettings.id,
			set: {
				autoGrantNewUsers: settings.enabled,
				autoGrantDays: settings.days,
				updatedBy: input.adminUserId
			}
		});
	return settings;
}

/** Grants the configured welcome subscription to a newly registered user. */
export async function grantNewUserSubscription(userId: string, now = new Date()) {
	const settings = await getNewUserGrantSettings();
	if (!settings.enabled) return null;
	return grantManual({
		userId,
		adminUserId: null,
		days: settings.days,
		pricePerDay: await getSubscriptionPricePerDay(),
		note: 'Автоматическая подписка новому пользователю',
		now
	});
}
