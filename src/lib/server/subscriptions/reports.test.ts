import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { db, closeDatabase } from '$lib/server/db';
import { user } from '$lib/server/db/auth.schema';
import { donationLedger, subscriptionSources, subscriptions } from '$lib/server/db/schema';
import {
	countActiveSubscribers,
	getActiveSubscriberIds,
	getDonationSummaries,
	getDonorLeaderboard,
	getRevenueSummary,
	getUserDonationSummary,
	isPublicDonor
} from '$lib/server/subscriptions/reports';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbIt = (name: string, fn: () => Promise<void>) =>
	it(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);
const DAY_MS = 86_400_000;

async function seedUsers(ids: string[]): Promise<void> {
	await db.insert(user).values(
		ids.map((id) => ({
			id,
			name: 'Reports User ' + id.slice(-2),
			email: id + '@example.test',
			emailVerified: true
		}))
	);
}

async function cleanupUsers(ids: string[], ledgerIds: string[] = []): Promise<void> {
	if (ledgerIds.length > 0) {
		await db.delete(donationLedger).where(inArray(donationLedger.id, ledgerIds));
	}
	await db.delete(donationLedger).where(inArray(donationLedger.userId, ids));
	for (const id of ids) await db.delete(user).where(eq(user.id, id));
}

describe('subscription reports (PostgreSQL)', () => {
	dbIt(
		'getActiveSubscriberIds keeps manual, lifetime and active sources but drops expired, blocked and revoked',
		async () => {
			const suffix = randomUUID().slice(0, 8);
			const ids = {
				manual: 'test-report-manual-' + suffix,
				lifetime: 'test-report-lifetime-' + suffix,
				expired: 'test-report-expired-' + suffix,
				blocked: 'test-report-blocked-' + suffix,
				revoked: 'test-report-revoked-' + suffix,
				sourceActive: 'test-report-source-' + suffix,
				sourceBlocked: 'test-report-source-blocked-' + suffix,
				sourceInactive: 'test-report-source-inactive-' + suffix
			};
			const now = new Date('2026-05-01T12:00:00.000Z');
			await seedUsers(Object.values(ids));
			try {
				await db.insert(subscriptions).values([
					{ userId: ids.manual, manualExpiresAt: new Date(now.getTime() + 2 * DAY_MS) },
					{ userId: ids.lifetime, isLifetime: true },
					{ userId: ids.expired, manualExpiresAt: new Date(now.getTime() - DAY_MS) },
					{
						userId: ids.blocked,
						manualExpiresAt: new Date(now.getTime() + 2 * DAY_MS),
						blockedAt: now
					},
					{
						userId: ids.revoked,
						manualExpiresAt: new Date(now.getTime() + 2 * DAY_MS),
						revokedAt: now,
						revokedRemainingMs: 2 * DAY_MS
					},
					// Active source on an otherwise active manual subscription dedupes in the union.
					{ userId: ids.sourceActive, manualExpiresAt: new Date(now.getTime() + 2 * DAY_MS) },
					{ userId: ids.sourceBlocked, blockedAt: now }
				]);
				await db.insert(subscriptionSources).values([
					{
						userId: ids.sourceActive,
						provider: 'telegram',
						externalId: 'tg-report-' + suffix,
						active: true
					},
					{
						userId: ids.sourceBlocked,
						provider: 'discord',
						externalId: 'dc-report-' + suffix,
						active: true
					},
					{
						userId: ids.sourceInactive,
						provider: 'telegram',
						externalId: 'tg-inactive-' + suffix,
						active: false
					}
				]);

				const active = await getActiveSubscriberIds(now);
				const activeSet = new Set(active);
				assert.equal(activeSet.has(ids.manual), true, 'active manual');
				assert.equal(activeSet.has(ids.lifetime), true, 'lifetime');
				assert.equal(activeSet.has(ids.sourceActive), true, 'active source + manual');
				assert.equal(activeSet.has(ids.expired), false, 'expired manual');
				assert.equal(activeSet.has(ids.blocked), false, 'blocked manual');
				assert.equal(activeSet.has(ids.revoked), false, 'revoked manual');
				assert.equal(activeSet.has(ids.sourceBlocked), false, 'blocked source');
				assert.equal(activeSet.has(ids.sourceInactive), false, 'inactive source');
				assert.equal(active.length, new Set(active).size, 'no duplicate subscriber ids');
				assert.equal(await countActiveSubscribers(now), active.length);
			} finally {
				await cleanupUsers(Object.values(ids));
			}
		}
	);

	dbIt(
		'donation summaries aggregate per user, ignore unknown ids and return a zero default',
		async () => {
			const suffix = randomUUID().slice(0, 8);
			const first = 'test-donation-first-' + suffix;
			const second = 'test-donation-second-' + suffix;
			const missing = 'test-donation-missing-' + suffix;
			const now = new Date('2030-01-01T00:00:00.000Z');
			await seedUsers([first, second]);
			let ledgerIds: string[] = [];
			try {
				const inserted = await db
					.insert(donationLedger)
					.values([
						{
							donorKey: randomUUID(),
							userId: first,
							amountRub: 100,
							pricePerDay: 7,
							source: 'manual',
							idempotencyKey: 'report-first-a-' + suffix,
							createdAt: new Date(now.getTime() - 5 * DAY_MS)
						},
						{
							donorKey: randomUUID(),
							userId: first,
							amountRub: 50,
							pricePerDay: 7,
							source: 'manual',
							idempotencyKey: 'report-first-b-' + suffix,
							createdAt: new Date(now.getTime() - 2 * DAY_MS)
						},
						{
							donorKey: randomUUID(),
							userId: second,
							amountRub: 25,
							pricePerDay: 7,
							source: 'boosty_telegram',
							idempotencyKey: 'report-second-' + suffix,
							createdAt: new Date(now.getTime() - DAY_MS)
						},
						{
							donorKey: randomUUID(),
							userId: null,
							amountRub: 7,
							source: 'manual',
							idempotencyKey: 'report-anon-' + suffix,
							createdAt: now
						}
					])
					.returning({ id: donationLedger.id });
				ledgerIds = inserted.map((row) => row.id);

				const map = await getDonationSummaries([first, second, missing, '', first]);
				assert.equal(map.size, 2);
				assert.deepEqual(map.get(first), {
					totalRub: 150,
					donationsCount: 2,
					lastDonationAt: new Date(now.getTime() - 2 * DAY_MS)
				});
				assert.equal(map.get(second)?.totalRub, 25);
				assert.equal(map.get(second)?.donationsCount, 1);
				assert.equal(map.get(second)?.lastDonationAt?.getTime(), now.getTime() - DAY_MS);
				assert.equal(map.has(missing), false);
				assert.deepEqual(await getUserDonationSummary(first), map.get(first));
				assert.deepEqual(await getUserDonationSummary(missing), {
					totalRub: 0,
					donationsCount: 0,
					lastDonationAt: null
				});
				assert.deepEqual(await getDonationSummaries([]), new Map());
			} finally {
				await cleanupUsers([first, second], ledgerIds);
			}
		}
	);

	dbIt(
		'revenue summary and donor leaderboard include new donations, honor privacy and period filters',
		async () => {
			const suffix = randomUUID().slice(0, 8);
			const visibleHigh = 'test-revenue-visible-' + suffix;
			const hiddenUser = 'test-revenue-hidden-' + suffix;
			const oldDonor = 'test-revenue-old-' + suffix;
			const ids = [visibleHigh, hiddenUser, oldDonor];
			const now = new Date('2030-06-01T00:00:00.000Z');
			const visibleDonorKey = randomUUID();
			let ledgerIds: string[] = [];
			await seedUsers(ids);
			await db
				.update(user)
				.set({ showInDonorsList: true, showDonationAmount: true })
				.where(eq(user.id, visibleHigh));
			await db
				.update(user)
				.set({ showInDonorsList: false, showDonationAmount: true })
				.where(eq(user.id, hiddenUser));
			await db
				.update(user)
				.set({ showInDonorsList: true, showDonationAmount: false })
				.where(eq(user.id, oldDonor));
			try {
				const inserted = await db
					.insert(donationLedger)
					.values([
						{
							donorKey: visibleDonorKey,
							userId: visibleHigh,
							amountRub: 50_000,
							pricePerDay: 7,
							source: 'manual',
							note: 'big recent donation',
							idempotencyKey: 'report-visible-a-' + suffix,
							createdAt: new Date(now.getTime() - 2 * DAY_MS)
						},
						{
							donorKey: visibleDonorKey,
							userId: visibleHigh,
							amountRub: 50,
							pricePerDay: 7,
							source: 'manual',
							idempotencyKey: 'report-visible-b-' + suffix,
							createdAt: new Date(now.getTime() - 60_000)
						},
						{
							donorKey: randomUUID(),
							userId: hiddenUser,
							amountRub: 70_000,
							pricePerDay: 7,
							source: 'boosty_telegram',
							idempotencyKey: 'report-hidden-' + suffix,
							createdAt: new Date(now.getTime() - DAY_MS)
						},
						{
							donorKey: randomUUID(),
							userId: oldDonor,
							amountRub: 99_999,
							pricePerDay: 7,
							source: 'manual',
							idempotencyKey: 'report-old-' + suffix,
							createdAt: new Date(now.getTime() - 40 * DAY_MS)
						}
					])
					.returning({ id: donationLedger.id });
				ledgerIds = inserted.map((row) => row.id);

				const revenue = await getRevenueSummary(now);
				assert.ok(revenue.totalRub >= 220_049);
				assert.ok(revenue.donationsCount >= 4);
				assert.ok(revenue.donors >= 3);
				assert.ok(
					revenue.lastDonationAt && revenue.lastDonationAt.getTime() >= now.getTime() - 2 * DAY_MS
				);
				assert.ok(revenue.last30Rub >= 120_050, '30-day revenue includes recent rows only');
				assert.ok(revenue.last30Count >= 3);
				const recentRow = revenue.recent.find((row) => row.note === 'big recent donation');
				assert.ok(recentRow, 'recent donations should include our latest visible donation');
				assert.equal(recentRow.userId, visibleHigh);
				assert.equal(recentRow.userName, 'Reports User ' + visibleHigh.slice(-2));
				assert.equal(recentRow.amountRub, 50_000);
				assert.equal(recentRow.days, null);
				assert.equal(recentRow.createdAt.getTime(), now.getTime() - 2 * DAY_MS);
				assert.ok(revenue.recent.length <= 100);

				const allBoard = await getDonorLeaderboard('all', null, now);
				const visibleEntry = allBoard.donors.find((entry) => entry.userId === visibleHigh);
				assert.ok(visibleEntry, 'visible donor must be in the all-time leaderboard');
				assert.equal(visibleEntry.displayName, 'Reports User ' + visibleHigh.slice(-2));
				assert.equal(visibleEntry.amountRub, 50_050);
				assert.equal(visibleEntry.donationsCount, 2);
				assert.equal(visibleEntry.isAnonymous, false);
				assert.equal(
					allBoard.donors.some((entry) => entry.userId === hiddenUser),
					false
				);
				assert.ok(allBoard.hiddenDonorsCount >= 1);
				const oldEntry = allBoard.donors.find((entry) => entry.userId === oldDonor);
				assert.ok(oldEntry, 'old donor belongs to the all-time leaderboard');
				assert.equal(oldEntry.amountRub, null, 'hidden amount must stay null');

				const monthBoard = await getDonorLeaderboard('month', null, now);
				assert.equal(monthBoard.period, 'month');
				assert.ok(monthBoard.donors.some((entry) => entry.userId === visibleHigh));
				assert.equal(
					monthBoard.donors.some((entry) => entry.userId === oldDonor),
					false
				);

				assert.equal(await isPublicDonor(visibleHigh), true);
				assert.equal(await isPublicDonor(hiddenUser), false);
				assert.equal(await isPublicDonor(null), false);
			} finally {
				await cleanupUsers(ids, ledgerIds);
			}
		}
	);
});

after(async () => {
	if (!hasDatabase) return;
	await closeDatabase();
});
