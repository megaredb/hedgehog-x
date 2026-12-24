import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbTest = (name: string, fn: () => Promise<void>) =>
	test(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);
const DAY_MS = 86_400_000;

dbTest('balance billing never charges an idle gap and activates paid days from now', async () => {
	const { db } = await import('$lib/server/db');
	const { user } = await import('$lib/server/db/auth.schema');
	const { donationLedger, subscriptionEvents, subscriptions } =
		await import('$lib/server/db/schema');
	const { and, eq } = await import('drizzle-orm');
	const { getSubscriptionPricePerDay } = await import('$lib/server/subscriptions/pricing');
	const { getBalanceRub, processBalanceBilling } =
		await import('$lib/server/subscriptions/balance-billing');
	const { getSubscriptionSummary } = await import('$lib/server/subscriptions/entitlement');
	const price = await getSubscriptionPricePerDay();
	const now = new Date('2026-09-01T12:00:00.000Z');
	const gaps = [
		{ days: 1, label: 'one day' },
		{ days: 180, label: '180 days' }
	];
	const ids: string[] = [];
	try {
		for (const gap of gaps) {
			const userId = 'test-balance-' + gap.days + '-' + randomUUID().slice(0, 8);
			const donorKey = randomUUID();
			ids.push(userId);
			await db.insert(user).values({
				id: userId,
				name: 'Balance Billing Test',
				email: userId + '@example.test',
				emailVerified: true
			});
			const oldExpiry = new Date(now.getTime() - gap.days * DAY_MS);
			await db.insert(subscriptions).values({ userId, manualExpiresAt: oldExpiry });
			await db.insert(donationLedger).values({
				donorKey,
				userId,
				amountRub: price * gap.days,
				pricePerDay: price,
				createdAt: now,
				source: 'manual',
				idempotencyKey: 'balance-test-' + userId
			});
			const before = await getSubscriptionSummary(userId, now);
			assert.equal(before.active, false);

			await processBalanceBilling(userId, now);

			const expectedEnd = new Date(now.getTime() + gap.days * DAY_MS);
			const summary = await getSubscriptionSummary(userId, now);
			assert.equal(summary.active, true, gap.label);
			assert.equal(summary.expiresAt?.getTime(), expectedEnd.getTime(), gap.label);
			assert.equal(await getBalanceRub(userId), 0, gap.label);
			const charges = await db
				.select()
				.from(subscriptionEvents)
				.where(
					and(eq(subscriptionEvents.userId, userId), eq(subscriptionEvents.type, 'balance_charge'))
				);
			assert.equal(charges.length, 1, gap.label);
			assert.equal(charges[0].days, gap.days, gap.label);
			assert.equal(charges[0].amountRub, price * gap.days, gap.label);
			// The new period starts from now, not from the old expiry.
			assert.equal(charges[0].beforeExpiresAt?.getTime(), now.getTime(), gap.label);
			assert.equal(charges[0].afterExpiresAt?.getTime(), expectedEnd.getTime(), gap.label);
		}
	} finally {
		for (const id of ids) {
			await db.delete(donationLedger).where(eq(donationLedger.userId, id));
			await db.delete(user).where(eq(user.id, id));
		}
	}
});

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
