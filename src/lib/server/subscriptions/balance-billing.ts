import { and, eq, isNotNull, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	donationLedger,
	subscriptionEvents,
	subscriptionSources,
	subscriptions
} from '$lib/server/db/schema';
import { getSubscriptionPricePerDay } from '$lib/server/subscriptions/pricing';

const DAY_MS = 86_400_000;

async function loadBalance(
	tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
	userId: string
): Promise<number> {
	const [donations] = await tx
		.select({ total: sql<number>`coalesce(sum(${donationLedger.amountRub}), 0)::int` })
		.from(donationLedger)
		.where(eq(donationLedger.userId, userId));
	const [manualGrants] = await tx
		.select({ total: sql<number>`coalesce(sum(${subscriptionEvents.amountRub}), 0)::int` })
		.from(subscriptionEvents)
		.where(
			and(
				eq(subscriptionEvents.userId, userId),
				eq(subscriptionEvents.type, 'grant'),
				isNotNull(subscriptionEvents.amountRub)
			)
		);
	const [charges] = await tx
		.select({ total: sql<number>`coalesce(sum(${subscriptionEvents.amountRub}), 0)::int` })
		.from(subscriptionEvents)
		.where(
			and(eq(subscriptionEvents.userId, userId), eq(subscriptionEvents.type, 'balance_charge'))
		);
	return Math.max(
		0,
		Number(donations?.total ?? 0) - Number(manualGrants?.total ?? 0) - Number(charges?.total ?? 0)
	);
}

export async function getBalanceRub(userId: string): Promise<number> {
	return db.transaction((tx) => loadBalance(tx, userId));
}

const MAX_BALANCE_BILLING_DAYS = 36_500;

/**
 * Converts the available donation balance into paid days lazily, starting from
 * `now`. The gap between an old expiry and the current visit is never billed.
 * If an existing manual period or a linked source is still active, the balance
 * stays untouched until it is needed.
 */
export async function processBalanceBilling(userId: string, now = new Date()): Promise<number> {
	const price = await getSubscriptionPricePerDay();
	if (price < 1) return 0;

	return db.transaction(async (tx) => {
		await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);

		const [existing] = await tx
			.select({ id: subscriptions.userId })
			.from(subscriptions)
			.where(eq(subscriptions.userId, userId))
			.limit(1);
		const [hasDonation] = await tx
			.select({ id: donationLedger.id })
			.from(donationLedger)
			.where(eq(donationLedger.userId, userId))
			.limit(1);
		if (!existing && !hasDonation) return 0;

		await tx.insert(subscriptions).values({ userId }).onConflictDoNothing();
		const [current] = await tx
			.select()
			.from(subscriptions)
			.where(eq(subscriptions.userId, userId))
			.for('update');
		if (!current || current.isLifetime || current.blockedAt || current.revokedAt) return 0;

		const [activeSource] = await tx
			.select({ provider: subscriptionSources.provider })
			.from(subscriptionSources)
			.where(
				and(
					eq(subscriptionSources.userId, userId),
					eq(subscriptionSources.provider, 'telegram'),
					eq(subscriptionSources.active, true)
				)
			)
			.limit(1);
		const [activeDiscord] = await tx
			.select({ provider: subscriptionSources.provider })
			.from(subscriptionSources)
			.where(
				and(
					eq(subscriptionSources.userId, userId),
					eq(subscriptionSources.provider, 'discord'),
					eq(subscriptionSources.active, true)
				)
			)
			.limit(1);
		if (activeSource || activeDiscord) return 0;
		// An existing paid period is left alone; balance is used only after it ends.
		if (current.manualExpiresAt && current.manualExpiresAt.getTime() > now.getTime()) return 0;

		const balance = await loadBalance(tx, userId);
		if (balance < price) return 0;
		const days = Math.min(Math.floor(balance / price), MAX_BALANCE_BILLING_DAYS);
		if (days <= 0) return 0;

		// Buy full days forward from the current moment. Previously the cursor was
		// the old expiry/donation date, so a new balance could be spent on months
		// of inactive gap (COR-04). The user never gets days before this moment.
		const periodStart = now;
		const periodEnd = new Date(periodStart.getTime() + days * DAY_MS);
		await tx.insert(subscriptionEvents).values({
			id: crypto.randomUUID(),
			userId,
			type: 'balance_charge',
			source: 'balance',
			days,
			amountRub: days * price,
			pricePerDay: price,
			beforeExpiresAt: periodStart,
			afterExpiresAt: periodEnd,
			beforeLifetime: false,
			afterLifetime: false,
			note: days === 1 ? 'Списание за день подписки' : 'Списание за дни подписки',
			createdAt: now
		});
		await tx
			.update(subscriptions)
			.set({ manualExpiresAt: periodEnd, updatedBy: null })
			.where(eq(subscriptions.userId, userId));
		return balance - days * price;
	});
}
