import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { db, closeDatabase } from '$lib/server/db';
import { session, user } from '$lib/server/db/auth.schema';
import { donationLedger, subscriptionEvents } from '$lib/server/db/schema';
import {
	SubscriptionError,
	adjustManualDays,
	countSubscriptionStates,
	getSubscriptionRecord,
	getSubscriptionSummaries,
	getSubscriptionSummary,
	grantManual,
	hasSubscriptionHistory,
	normalizeGrantIdempotencyKey,
	recordSourceState,
	restoreSubscription,
	revokeManual,
	setBlocked
} from '$lib/server/subscriptions/entitlement';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbIt = (name: string, fn: () => Promise<void>) =>
	it(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);
const DAY_MS = 86_400_000;
const NOW = new Date('2026-03-01T12:00:00.000Z');

async function withUsers(
	count: number,
	fn: (ctx: { ids: string[]; adminId: string }) => Promise<void>
): Promise<void> {
	const suffix = randomUUID().slice(0, 8);
	const adminId = 'test-sub-admin-' + suffix;
	const ids = Array.from({ length: count }, (_, index) => 'test-sub-' + suffix + '-' + index);
	await db.insert(user).values([
		{
			id: adminId,
			name: 'Subscription Admin',
			email: adminId + '@example.test',
			emailVerified: true,
			role: 'admin'
		},
		...ids.map((id) => ({
			id,
			name: 'Subscription User',
			email: id + '@example.test',
			emailVerified: true
		}))
	]);
	try {
		await fn({ ids, adminId });
	} finally {
		await db.delete(donationLedger).where(inArray(donationLedger.userId, ids));
		for (const id of ids) await db.delete(user).where(eq(user.id, id));
		await db.delete(user).where(eq(user.id, adminId));
	}
}

describe('subscription input normalization (no database)', () => {
	it('grantManual rejects invalid days, amounts and missing terms before touching the database', async () => {
		const base = { userId: 'no-such-user', adminUserId: null, pricePerDay: 10 };
		const cases: Array<{
			label: string;
			input: Parameters<typeof grantManual>[0];
			message: RegExp;
		}> = [
			{ label: 'zero days', input: { ...base, days: 0 }, message: /Количество дней/ },
			{ label: 'negative days', input: { ...base, days: -5 }, message: /Количество дней/ },
			{ label: 'too many days', input: { ...base, days: 36_501 }, message: /Количество дней/ },
			{
				label: 'non-numeric days',
				input: { ...base, days: 'abc' as unknown as number },
				message: /Количество дней/
			},
			{
				label: 'amount below one day',
				input: { ...base, amountRub: 9 },
				message: /Сумма должна быть/
			},
			{
				label: 'amount above maximum',
				input: { ...base, amountRub: 1_000_001 },
				message: /Сумма должна быть/
			},
			{
				label: 'nothing specified',
				input: { ...base },
				message: /Укажите дни, сумму или бессрочную/
			},
			{
				label: 'lifetime explicitly false with no terms',
				input: { ...base, lifetime: false },
				message: /Укажите дни, сумму или бессрочную/
			}
		];
		for (const item of cases) {
			await assert.rejects(
				grantManual(item.input),
				(error: unknown) => error instanceof SubscriptionError && item.message.test(error.message),
				item.label
			);
		}
	});

	it('normalizeGrantIdempotencyKey trims, keeps short keys and hashes long keys', () => {
		const rows: Array<[string | null | undefined, string | null]> = [
			[undefined, null],
			[null, null],
			['', null],
			['   ', null],
			['  op-123  ', 'op-123'],
			['k'.repeat(128), 'k'.repeat(128)]
		];
		for (const [raw, expected] of rows) {
			assert.equal(normalizeGrantIdempotencyKey(raw), expected, String(raw));
		}
		const long = normalizeGrantIdempotencyKey('k'.repeat(129));
		assert.match(long ?? '', /^sha256:[a-f0-9]{64}$/);
		assert.equal(long, normalizeGrantIdempotencyKey('k'.repeat(129)));
	});
});

describe('subscription entitlement flows (PostgreSQL)', () => {
	dbIt(
		'grantManual: days stack from the current expiry, expired renews from now, amount is whole days, lifetime wins',
		async () => {
			await withUsers(4, async ({ ids, adminId }) => {
				const [stacked, expired, byAmount, lifetime] = ids;

				const first = await grantManual({
					userId: stacked,
					adminUserId: adminId,
					days: 5,
					pricePerDay: 10,
					now: NOW
				});
				assert.equal(first.replayed, false);
				assert.equal(first.days, 5);
				assert.equal(first.expiresAt?.getTime(), NOW.getTime() + 5 * DAY_MS);

				const second = await grantManual({
					userId: stacked,
					adminUserId: adminId,
					days: 3,
					pricePerDay: 10,
					now: new Date(NOW.getTime() + DAY_MS)
				});
				assert.equal(second.expiresAt?.getTime(), NOW.getTime() + 8 * DAY_MS);

				// An already-expired subscription restarts from now instead of compounding the gap.
				await grantManual({
					userId: expired,
					adminUserId: adminId,
					days: 1,
					pricePerDay: 10,
					now: new Date(NOW.getTime() - 10 * DAY_MS)
				});
				const renewed = await grantManual({
					userId: expired,
					adminUserId: adminId,
					days: 2,
					pricePerDay: 10,
					now: NOW
				});
				assert.equal(renewed.expiresAt?.getTime(), NOW.getTime() + 2 * DAY_MS);

				const amountGrant = await grantManual({
					userId: byAmount,
					adminUserId: adminId,
					amountRub: 25,
					pricePerDay: 10,
					now: NOW
				});
				assert.equal(amountGrant.days, 2);
				assert.equal(amountGrant.amountRub, 25);
				assert.equal(amountGrant.expiresAt?.getTime(), NOW.getTime() + 2 * DAY_MS);
				const ledger = await db
					.select({ amountRub: donationLedger.amountRub, source: donationLedger.source })
					.from(donationLedger)
					.where(eq(donationLedger.userId, byAmount));
				assert.deepEqual(ledger, [{ amountRub: 25, source: 'manual' }]);

				const lifetimeGrant = await grantManual({
					userId: lifetime,
					adminUserId: adminId,
					lifetime: true,
					pricePerDay: 10,
					now: NOW
				});
				assert.equal(lifetimeGrant.isLifetime, true);
				assert.equal(lifetimeGrant.days, null);
				assert.equal(lifetimeGrant.expiresAt, null);
				const lifetimeSummary = await getSubscriptionSummary(
					lifetime,
					new Date(NOW.getTime() + 400 * DAY_MS)
				);
				assert.equal(lifetimeSummary.active, true);
				assert.equal(lifetimeSummary.isLifetime, true);
				assert.equal(lifetimeSummary.source, 'lifetime');

				const summaries = await getSubscriptionSummaries(ids, NOW);
				assert.equal(summaries.size, 4);
				for (const id of ids) assert.equal(summaries.get(id)?.active, true, id);
				assert.equal((await getSubscriptionSummaries([], NOW)).size, 0);
			});
		}
	);

	dbIt('grantManual replays an idempotency key without extending the expiry twice', async () => {
		await withUsers(1, async ({ ids, adminId }) => {
			const [userId] = ids;
			const first = await grantManual({
				userId,
				adminUserId: adminId,
				days: 3,
				pricePerDay: 10,
				idempotencyKey: 'op-1',
				now: NOW
			});
			assert.equal(first.replayed, false);
			const replay = await grantManual({
				userId,
				adminUserId: adminId,
				days: 5,
				pricePerDay: 10,
				idempotencyKey: 'op-1',
				now: new Date(NOW.getTime() + DAY_MS)
			});
			assert.equal(replay.replayed, true);
			assert.equal(replay.days, 3);
			assert.equal(replay.expiresAt?.getTime(), first.expiresAt?.getTime());

			const record = await getSubscriptionRecord(userId);
			assert.equal(record?.manualExpiresAt?.getTime(), NOW.getTime() + 3 * DAY_MS);
			const grants = await db
				.select({ id: subscriptionEvents.id })
				.from(subscriptionEvents)
				.where(eq(subscriptionEvents.userId, userId));
			assert.equal(grants.length, 1);

			const otherKey = await grantManual({
				userId,
				adminUserId: adminId,
				days: 1,
				pricePerDay: 10,
				idempotencyKey: 'op-2',
				now: NOW
			});
			assert.equal(otherKey.replayed, false);
			assert.equal(
				(await getSubscriptionRecord(userId))?.manualExpiresAt?.getTime(),
				NOW.getTime() + 4 * DAY_MS
			);
		});
	});

	dbIt(
		'grant while blocked accumulates blockedRemainingMs; lifetime clears the frozen remainder',
		async () => {
			await withUsers(1, async ({ ids, adminId }) => {
				const [userId] = ids;
				await grantManual({ userId, adminUserId: adminId, days: 10, pricePerDay: 10, now: NOW });
				await setBlocked(userId, true, adminId, 'pause', new Date(NOW.getTime() + 4 * DAY_MS));
				let record = await getSubscriptionRecord(userId);
				assert.equal(record?.blockedRemainingMs, 6 * DAY_MS);
				assert.equal(record?.manualExpiresAt, null);

				const whileBlocked = await grantManual({
					userId,
					adminUserId: adminId,
					days: 3,
					pricePerDay: 10,
					now: new Date(NOW.getTime() + 5 * DAY_MS)
				});
				assert.equal(whileBlocked.days, 3);
				assert.equal(whileBlocked.expiresAt, null);
				record = await getSubscriptionRecord(userId);
				assert.equal(record?.blockedRemainingMs, 9 * DAY_MS);
				assert.equal(record?.manualExpiresAt, null);

				const summaryBlocked = await getSubscriptionSummary(
					userId,
					new Date(NOW.getTime() + 5 * DAY_MS)
				);
				assert.equal(summaryBlocked.active, false);
				assert.equal(summaryBlocked.blocked, true);

				await grantManual({
					userId,
					adminUserId: adminId,
					lifetime: true,
					pricePerDay: 10,
					now: new Date(NOW.getTime() + 5 * DAY_MS)
				});
				record = await getSubscriptionRecord(userId);
				assert.equal(record?.isLifetime, true);
				assert.equal(record?.blockedRemainingMs, null);
				assert.equal(record?.manualExpiresAt, null);

				await setBlocked(userId, false, adminId, null, new Date(NOW.getTime() + 6 * DAY_MS));
				const summary = await getSubscriptionSummary(userId, new Date(NOW.getTime() + 6 * DAY_MS));
				assert.equal(summary.active, true);
				assert.equal(summary.isLifetime, true);
			});
		}
	);

	dbIt(
		'revoke freezes the remaining days and restore resumes them from the restore moment',
		async () => {
			await withUsers(1, async ({ ids, adminId }) => {
				const [userId] = ids;
				const grant = await grantManual({
					userId,
					adminUserId: adminId,
					days: 10,
					pricePerDay: 10,
					now: NOW
				});
				const revokeAt = new Date(NOW.getTime() + 4 * DAY_MS);
				assert.equal(await revokeManual(userId, adminId, 'chargeback', revokeAt), true);
				let record = await getSubscriptionRecord(userId);
				assert.equal(record?.revokedAt?.getTime(), revokeAt.getTime());
				assert.equal(record?.manualExpiresAt, null);
				assert.equal(record?.revokedRemainingMs, grant.expiresAt!.getTime() - revokeAt.getTime());

				const revokedSummary = await getSubscriptionSummary(userId, revokeAt);
				assert.equal(revokedSummary.active, false);
				assert.equal(revokedSummary.revoked, true);
				assert.equal(revokedSummary.revokedDaysLeft, 6);
				assert.equal(await revokeManual(userId, adminId, null, revokeAt), false);

				const restoreAt = new Date(NOW.getTime() + 6 * DAY_MS);
				assert.equal(await restoreSubscription(userId, adminId, 'ok', restoreAt), true);
				assert.equal(await restoreSubscription(userId, adminId, null, restoreAt), false);
				record = await getSubscriptionRecord(userId);
				assert.equal(record?.revokedAt, null);
				assert.equal(record?.revokedRemainingMs, null);
				assert.equal(record?.manualExpiresAt?.getTime(), restoreAt.getTime() + 6 * DAY_MS);
				const restoredSummary = await getSubscriptionSummary(userId, restoreAt);
				assert.equal(restoredSummary.active, true);
			});
		}
	);

	dbIt(
		'setBlocked deletes sessions, keeps the frozen remainder stable while blocked, and resumes on unblock',
		async () => {
			await withUsers(1, async ({ ids, adminId }) => {
				const [userId] = ids;
				const sessionId = 'test-sub-session-' + randomUUID().slice(0, 8);
				await db.insert(session).values({
					id: sessionId,
					token: 'tok-' + sessionId,
					userId,
					expiresAt: new Date(NOW.getTime() + 30 * DAY_MS)
				});
				await grantManual({ userId, adminUserId: adminId, days: 10, pricePerDay: 10, now: NOW });
				const blockAt = new Date(NOW.getTime() + 4 * DAY_MS);
				await setBlocked(userId, true, adminId, '  abuse  ', blockAt);
				assert.equal((await db.select().from(session).where(eq(session.id, sessionId))).length, 0);
				let record = await getSubscriptionRecord(userId);
				assert.equal(record?.blockedReason, 'abuse');
				assert.equal(record?.blockedAt?.getTime(), blockAt.getTime());
				assert.equal(record?.blockedRemainingMs, 6 * DAY_MS);
				assert.equal(record?.manualExpiresAt, null);

				// Re-blocking keeps the original freeze and timestamp.
				await setBlocked(
					userId,
					true,
					adminId,
					'abuse again',
					new Date(NOW.getTime() + 5 * DAY_MS)
				);
				record = await getSubscriptionRecord(userId);
				assert.equal(record?.blockedAt?.getTime(), blockAt.getTime());
				assert.equal(record?.blockedRemainingMs, 6 * DAY_MS);

				const unblockAt = new Date(NOW.getTime() + 6 * DAY_MS);
				await setBlocked(userId, false, adminId, null, unblockAt);
				record = await getSubscriptionRecord(userId);
				assert.equal(record?.blockedAt, null);
				assert.equal(record?.blockedRemainingMs, null);
				assert.equal(record?.manualExpiresAt?.getTime(), unblockAt.getTime() + 6 * DAY_MS);
				const summary = await getSubscriptionSummary(userId, unblockAt);
				assert.equal(summary.active, true);
				assert.equal(summary.blocked, false);
			});
		}
	);

	dbIt(
		'adjustManualDays edits active, revoked and blocked remainders and rejects invalid input',
		async () => {
			await withUsers(4, async ({ ids, adminId }) => {
				const [active, revoked, blocked, lifetime] = ids;
				await grantManual({
					userId: active,
					adminUserId: adminId,
					days: 5,
					pricePerDay: 10,
					now: NOW
				});
				const added = await adjustManualDays({
					userId: active,
					deltaDays: 2,
					adminUserId: adminId,
					now: NOW
				});
				assert.equal(added.expiresAt?.getTime(), NOW.getTime() + 7 * DAY_MS);
				const subbed = await adjustManualDays({
					userId: active,
					deltaDays: -3,
					adminUserId: adminId,
					now: NOW
				});
				assert.equal(subbed.expiresAt?.getTime(), NOW.getTime() + 4 * DAY_MS);
				const expired = await adjustManualDays({
					userId: active,
					deltaDays: -10,
					adminUserId: adminId,
					now: NOW
				});
				assert.equal(expired.expiresAt, null);

				await grantManual({
					userId: revoked,
					adminUserId: adminId,
					days: 10,
					pricePerDay: 10,
					now: NOW
				});
				const revokeAt = new Date(NOW.getTime() + 4 * DAY_MS);
				await revokeManual(revoked, adminId, null, revokeAt);
				await adjustManualDays({
					userId: revoked,
					deltaDays: -2,
					adminUserId: adminId,
					now: new Date(NOW.getTime() + 5 * DAY_MS)
				});
				let record = await getSubscriptionRecord(revoked);
				assert.equal(record?.revokedRemainingMs, 4 * DAY_MS);
				assert.equal(record?.manualExpiresAt, null);
				const restoreAt = new Date(NOW.getTime() + 5 * DAY_MS);
				await restoreSubscription(revoked, adminId, null, restoreAt);
				record = await getSubscriptionRecord(revoked);
				assert.equal(record?.manualExpiresAt?.getTime(), restoreAt.getTime() + 4 * DAY_MS);

				await grantManual({
					userId: blocked,
					adminUserId: adminId,
					days: 10,
					pricePerDay: 10,
					now: NOW
				});
				await setBlocked(blocked, true, adminId, 'pause', revokeAt);
				await adjustManualDays({
					userId: blocked,
					deltaDays: 1,
					adminUserId: adminId,
					now: new Date(NOW.getTime() + 5 * DAY_MS)
				});
				record = await getSubscriptionRecord(blocked);
				assert.equal(record?.blockedRemainingMs, 7 * DAY_MS);
				assert.equal(record?.manualExpiresAt, null);

				await assert.rejects(
					adjustManualDays({ userId: active, deltaDays: 0, adminUserId: adminId, now: NOW }),
					SubscriptionError
				);
				await grantManual({
					userId: lifetime,
					adminUserId: adminId,
					lifetime: true,
					pricePerDay: 10,
					now: NOW
				});
				await assert.rejects(
					adjustManualDays({ userId: lifetime, deltaDays: 1, adminUserId: adminId, now: NOW }),
					SubscriptionError
				);
			});
		}
	);

	dbIt(
		'recordSourceState writes events only on transitions and a source grants access without a manual date',
		async () => {
			await withUsers(1, async ({ ids }) => {
				const [userId] = ids;
				const externalId = 'tg-source-' + randomUUID().slice(0, 8);
				const first = await recordSourceState({
					userId,
					provider: 'telegram',
					externalId,
					active: true,
					checkedAt: NOW
				});
				assert.equal(first.changed, true);
				const same = await recordSourceState({
					userId,
					provider: 'telegram',
					externalId,
					active: true,
					checkedAt: NOW
				});
				assert.equal(same.changed, false);

				let summary = await getSubscriptionSummary(userId, NOW);
				assert.equal(summary.active, true);
				assert.equal(summary.source, 'telegram');
				assert.equal(summary.telegramActive, true);
				assert.equal(await hasSubscriptionHistory(userId), true);
				assert.deepEqual(await countSubscriptionStates([userId], NOW), {
					active: 1,
					boosty: 1,
					expiring: 0,
					lifetime: 0,
					blocked: 0
				});

				const deactivated = await recordSourceState({
					userId,
					provider: 'telegram',
					externalId,
					active: false,
					checkedAt: NOW
				});
				assert.equal(deactivated.changed, true);
				summary = await getSubscriptionSummary(userId, NOW);
				assert.equal(summary.active, false);
				assert.equal(summary.telegramActive, false);
				const events = await db
					.select({ type: subscriptionEvents.type })
					.from(subscriptionEvents)
					.where(eq(subscriptionEvents.userId, userId));
				assert.deepEqual(events.map((event) => event.type).sort(), [
					'source_activate',
					'source_deactivate'
				]);
			});
		}
	);
});

after(async () => {
	if (!hasDatabase) return;
	await closeDatabase();
});
