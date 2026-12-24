import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { db, closeDatabase } from '$lib/server/db';
import { user } from '$lib/server/db/auth.schema';
import { subscriptionPriceChanges, subscriptionPriceNotices } from '$lib/server/db/schema';
import {
	PriceChangeError,
	dismissNoticesForUser,
	dismissPriceNotice,
	getActivePriceNotices,
	getSubscriptionPricePerDay,
	setSubscriptionPrice
} from '$lib/server/subscriptions/pricing';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbIt = (name: string, fn: () => Promise<void>) =>
	it(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);
const NOW = new Date('2026-04-01T10:00:00.000Z');

describe('setSubscriptionPrice validation (no database writes)', () => {
	it('rejects out-of-range prices and unknown scopes with PriceChangeError', async () => {
		const invalidPrices = [0, -1, 100_001, Number.NaN, Number.POSITIVE_INFINITY];
		for (const newPrice of invalidPrices) {
			await assert.rejects(
				setSubscriptionPrice({ newPrice, scope: 'new', adminUserId: 'nobody' }),
				(error: unknown) => error instanceof PriceChangeError && /Цена дня/.test(error.message),
				String(newPrice)
			);
		}
		const invalidScopes = ['everyone', '', 'ALL'];
		for (const scope of invalidScopes) {
			await assert.rejects(
				setSubscriptionPrice({
					newPrice: 10,
					scope: scope as 'all' | 'new',
					adminUserId: 'nobody'
				}),
				(error: unknown) => error instanceof PriceChangeError && /режим/.test(error.message),
				scope
			);
		}
	});
});

describe('subscription pricing and notices (PostgreSQL)', () => {
	dbIt(
		'getSubscriptionPricePerDay returns a positive price and setSubscriptionPrice rejects the current price without side effects',
		async () => {
			const suffix = randomUUID().slice(0, 8);
			const adminId = 'test-price-admin-' + suffix;
			await db.insert(user).values({
				id: adminId,
				name: 'Price Admin',
				email: adminId + '@example.test',
				emailVerified: true,
				role: 'admin'
			});
			try {
				const price = await getSubscriptionPricePerDay();
				assert.ok(Number.isInteger(price) && price >= 1, 'price should be a positive integer');
				assert.equal(await getSubscriptionPricePerDay(), price);

				const changesBefore = await db
					.select({ id: subscriptionPriceChanges.id })
					.from(subscriptionPriceChanges);
				await assert.rejects(
					setSubscriptionPrice({ newPrice: price, scope: 'new', adminUserId: adminId, now: NOW }),
					(error: unknown) =>
						error instanceof PriceChangeError && /Цена уже такая/.test(error.message)
				);
				const changesAfter = await db
					.select({ id: subscriptionPriceChanges.id })
					.from(subscriptionPriceChanges);
				assert.equal(changesAfter.length, changesBefore.length);
				assert.equal(await getSubscriptionPricePerDay(), price);
			} finally {
				await db.delete(user).where(eq(user.id, adminId));
			}
		}
	);

	dbIt(
		'price notices are listed newest-first, scoped to their owner, and dismissed once',
		async () => {
			const suffix = randomUUID().slice(0, 8);
			const adminId = 'test-notice-admin-' + suffix;
			const firstUserId = 'test-notice-first-' + suffix;
			const secondUserId = 'test-notice-second-' + suffix;
			const olderChangeId = 'price-change-old-' + suffix;
			const newerChangeId = 'price-change-new-' + suffix;

			await db.insert(user).values([
				{
					id: adminId,
					name: 'Notice Admin',
					email: adminId + '@example.test',
					emailVerified: true,
					role: 'admin'
				},
				{
					id: firstUserId,
					name: 'Notice One',
					email: firstUserId + '@example.test',
					emailVerified: true
				},
				{
					id: secondUserId,
					name: 'Notice Two',
					email: secondUserId + '@example.test',
					emailVerified: true
				}
			]);
			try {
				await db.insert(subscriptionPriceChanges).values([
					{
						id: olderChangeId,
						oldPrice: 7,
						newPrice: 10,
						scope: 'all',
						adminUserId: adminId,
						createdAt: new Date(NOW.getTime() - 60_000)
					},
					{
						id: newerChangeId,
						oldPrice: 10,
						newPrice: 14,
						scope: 'new',
						adminUserId: adminId,
						createdAt: NOW
					}
				]);
				await db.insert(subscriptionPriceNotices).values([
					{
						userId: firstUserId,
						priceChangeId: olderChangeId,
						oldPrice: 7,
						newPrice: 10,
						scope: 'all',
						createdAt: new Date(NOW.getTime() - 60_000)
					},
					{
						userId: firstUserId,
						priceChangeId: newerChangeId,
						oldPrice: 10,
						newPrice: 14,
						scope: 'new',
						createdAt: NOW
					},
					{
						userId: secondUserId,
						priceChangeId: newerChangeId,
						oldPrice: 10,
						newPrice: 14,
						scope: 'new',
						createdAt: NOW
					}
				]);

				const listed = await getActivePriceNotices(firstUserId);
				assert.equal(listed.length, 2);
				assert.deepEqual(
					listed.map((notice) => [notice.oldPrice, notice.newPrice, notice.scope]),
					[
						[10, 14, 'new'],
						[7, 10, 'all']
					]
				);
				const olderNotice = listed.find((notice) => notice.oldPrice === 7);
				assert.ok(olderNotice);

				// Another user cannot dismiss someone else's notice.
				assert.equal(await dismissPriceNotice(secondUserId, olderNotice.id, NOW), false);
				assert.equal((await getActivePriceNotices(firstUserId)).length, 2);

				// The owner can dismiss it once; a repeat is a no-op.
				assert.equal(await dismissPriceNotice(firstUserId, olderNotice.id, NOW), true);
				assert.equal(await dismissPriceNotice(firstUserId, olderNotice.id, NOW), false);
				assert.equal((await getActivePriceNotices(firstUserId)).length, 1);

				// Bulk dismissal is owner-scoped and reports the affected row count.
				assert.equal(
					await dismissNoticesForUser(firstUserId, 'renewal', new Date(NOW.getTime() + 1000)),
					1
				);
				assert.equal(await dismissNoticesForUser(firstUserId, 'renewal', NOW), 0);
				assert.deepEqual(await getActivePriceNotices(firstUserId), []);
				assert.equal((await getActivePriceNotices(secondUserId)).length, 1);

				const dismissed = await db
					.select({
						dismissedReason: subscriptionPriceNotices.dismissedReason,
						userId: subscriptionPriceNotices.userId
					})
					.from(subscriptionPriceNotices)
					.where(inArray(subscriptionPriceNotices.userId, [firstUserId, secondUserId]));
				const firstRows = dismissed.filter((row) => row.userId === firstUserId);
				assert.equal(firstRows.length, 2);
				assert.ok(
					firstRows.every(
						(row) => row.dismissedReason === 'renewal' || row.dismissedReason === 'user'
					)
				);
				const secondRows = dismissed.filter((row) => row.userId === secondUserId);
				assert.equal(secondRows.length, 1);
			} finally {
				await db.delete(user).where(inArray(user.id, [firstUserId, secondUserId]));
				await db
					.delete(subscriptionPriceChanges)
					.where(inArray(subscriptionPriceChanges.id, [olderChangeId, newerChangeId]));
				await db.delete(user).where(eq(user.id, adminId));
			}
		}
	);
});

after(async () => {
	if (!hasDatabase) return;
	await closeDatabase();
});
