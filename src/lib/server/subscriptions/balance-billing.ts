import { and, asc, desc, eq, isNotNull, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	donationLedger,
	subscriptionEvents,
	subscriptionSources,
	subscriptions
} from '$lib/server/db/schema';
import { getSubscriptionPricePerDay } from './pricing';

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

/**
 * Lazily charges completed days from the donation balance.
 *
 * A day is charged only when the full price is available. A blocked or
 * revoked subscription is paused: no charges are written and the balance is
 * left untouched. Only completed day boundaries are billed, so the first
 * possible charge is one day after the start of the balance.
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
		const [earliestDonation] = await tx
			.select({ createdAt: donationLedger.createdAt })
			.from(donationLedger)
			.where(eq(donationLedger.userId, userId))
			.orderBy(asc(donationLedger.createdAt))
			.limit(1);
		if (!existing && !earliestDonation) return 0;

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

		let balance = await loadBalance(tx, userId);
		if (balance < price) return 0;

		const [lastCharge] = await tx
			.select({ afterExpiresAt: subscriptionEvents.afterExpiresAt })
			.from(subscriptionEvents)
			.where(
				and(eq(subscriptionEvents.userId, userId), eq(subscriptionEvents.type, 'balance_charge'))
			)
			.orderBy(desc(subscriptionEvents.createdAt))
			.limit(1);
		const [lastUnblock] = await tx
			.select({ createdAt: subscriptionEvents.createdAt })
			.from(subscriptionEvents)
			.where(and(eq(subscriptionEvents.userId, userId), eq(subscriptionEvents.type, 'unblock')))
			.orderBy(desc(subscriptionEvents.createdAt))
			.limit(1);

		let cursor = current.manualExpiresAt;
		if (cursor && cursor.getTime() > now.getTime()) return 0;
		if (lastCharge?.afterExpiresAt && (!cursor || lastCharge.afterExpiresAt > cursor)) {
			cursor = lastCharge.afterExpiresAt;
		}
		if (lastUnblock?.createdAt && (!cursor || lastUnblock.createdAt > cursor)) {
			cursor = lastUnblock.createdAt;
		}
		if (!cursor) cursor = earliestDonation?.createdAt ?? null;
		if (!cursor) return 0;
		let cursorDate: Date = cursor;

		let chargedDays = 0;
		while (balance >= price) {
			const next = new Date(cursorDate.getTime() + DAY_MS);
			if (next.getTime() > now.getTime()) break;
			const before = cursorDate;
			cursorDate = next;
			balance -= price;
			chargedDays += 1;
			await tx.insert(subscriptionEvents).values({
				id: crypto.randomUUID(),
				userId,
				type: 'balance_charge',
				source: 'balance',
				days: 1,
				amountRub: price,
				pricePerDay: price,
				beforeExpiresAt: before,
				afterExpiresAt: next,
				beforeLifetime: false,
				afterLifetime: false,
				note: 'Списание за день подписки',
				createdAt: next
			});
		}

		if (chargedDays > 0) {
			await tx
				.update(subscriptions)
				.set({ manualExpiresAt: cursorDate, updatedBy: null })
				.where(eq(subscriptions.userId, userId));
		}
		return balance;
	});
}
