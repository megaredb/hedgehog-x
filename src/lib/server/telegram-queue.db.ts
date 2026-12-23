import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const hasDatabase = Boolean(process.env.DATABASE_URL);

test(
	'telegram queue: atomic concurrent claims, per-chat ordering and lease recovery',
	{ skip: hasDatabase ? false : 'DATABASE_URL is not set' },
	async () => {
		const { claimTelegramDelivery, TELEGRAM_DELIVERY_LEASE_MS } =
			await import('$lib/server/telegram-notifications');
		const { db } = await import('$lib/server/db');
		const { user } = await import('$lib/server/db/auth.schema');
		const { notifications, telegramDeliveries } = await import('$lib/server/db/schema');
		const { eq } = await import('drizzle-orm');
		const prefix = 'test-tg-' + Date.now();
		const userId = prefix + '-user';
		const now = Date.now();
		try {
			await db.insert(user).values({
				id: userId,
				name: 'Telegram Queue Test',
				email: prefix + '@example.test',
				emailVerified: true
			});
			const notificationIds = [0, 1, 2].map((i) => prefix + '-n' + i);
			await db.insert(notifications).values(
				notificationIds.map((id, i) => ({
					id,
					userId,
					dedupeKey: prefix + '-dedupe-' + i,
					kind: 'system',
					title: 'Queue test',
					body: 'Body'
				}))
			);
			const chatA = prefix + '-chat-a';
			const chatB = prefix + '-chat-b';
			await db.insert(telegramDeliveries).values([
				{
					notificationId: notificationIds[0],
					userId,
					chatId: chatA,
					text: 'a1',
					status: 'pending',
					nextAttemptAt: new Date(now - 1_000),
					createdAt: new Date(now - 3_000)
				},
				{
					notificationId: notificationIds[1],
					userId,
					chatId: chatA,
					text: 'a2',
					status: 'pending',
					nextAttemptAt: new Date(now - 1_000),
					createdAt: new Date(now - 2_000)
				},
				{
					notificationId: notificationIds[2],
					userId,
					chatId: chatB,
					text: 'b1',
					status: 'pending',
					nextAttemptAt: new Date(now - 1_000),
					createdAt: new Date(now - 1_000)
				}
			]);

			// Two workers claiming at once get different rows; a later row of the
			// same chat is blocked while the first one is in flight.
			const [first, second] = await Promise.all([
				claimTelegramDelivery('worker-1', new Date(now)),
				claimTelegramDelivery('worker-2', new Date(now))
			]);
			assert.ok(first && second);
			assert.notEqual(first.id, second.id);
			assert.deepEqual([first.chatId, second.chatId].sort(), [chatA, chatB]);
			assert.equal(await claimTelegramDelivery('worker-3', new Date(now)), null);
			assert.equal(
				await claimTelegramDelivery('worker-4', new Date(now + TELEGRAM_DELIVERY_LEASE_MS - 1_000)),
				null
			);

			// Crash: the lease expires and the oldest row of the chat is reclaimed
			// with a higher attempt counter (the second row stays blocked behind it).
			const later = new Date(now + TELEGRAM_DELIVERY_LEASE_MS + 1_000);
			const reclaimed = await claimTelegramDelivery('worker-5', later);
			assert.ok(reclaimed);
			assert.equal(reclaimed.text, 'a1');
			assert.equal(reclaimed.attempts, 2);
			assert.equal(reclaimed.leaseOwner, 'worker-5');
			await db
				.update(telegramDeliveries)
				.set({ status: 'sent', leaseOwner: null, leaseExpiresAt: null })
				.where(eq(telegramDeliveries.id, reclaimed.id));
			const nextA = await claimTelegramDelivery('worker-6', later);
			assert.ok(nextA);
			assert.equal(nextA.text, 'a2');
			await db
				.update(telegramDeliveries)
				.set({ status: 'sent', leaseOwner: null, leaseExpiresAt: null })
				.where(eq(telegramDeliveries.id, nextA.id));
			const nextB = await claimTelegramDelivery('worker-7', later);
			assert.ok(nextB);
			assert.equal(nextB.chatId, chatB);
		} finally {
			await db.delete(user).where(eq(user.id, userId));
		}
	}
);

test(
	'telegram queue: 429 backoff pauses all pending rows and a later tick sends them',
	{ skip: hasDatabase ? false : 'DATABASE_URL is not set' },
	async () => {
		const { flushTelegramQueue } = await import('$lib/server/telegram-notifications');
		const { TelegramApiError } = await import('$lib/server/telegram/api');
		const { db } = await import('$lib/server/db');
		const { user } = await import('$lib/server/db/auth.schema');
		const { notifications, telegramDeliveries } = await import('$lib/server/db/schema');
		const { eq, inArray } = await import('drizzle-orm');
		const prefix = 'test-tg429-' + Date.now();
		const userId = prefix + '-user';
		const notificationIds = [0, 1].map((i) => prefix + '-n' + i);
		try {
			await db.insert(user).values({
				id: userId,
				name: 'Telegram Backoff Test',
				email: prefix + '@example.test',
				emailVerified: true
			});
			await db.insert(notifications).values(
				notificationIds.map((id, i) => ({
					id,
					userId,
					dedupeKey: prefix + '-dedupe-' + i,
					kind: 'system'
				}))
			);
			const due = new Date(Date.now() - 1_000);
			const insertedDeliveries = await db
				.insert(telegramDeliveries)
				.values([
					{
						notificationId: notificationIds[0],
						userId,
						chatId: prefix + '-chat-a',
						text: 'one',
						status: 'pending',
						nextAttemptAt: due
					},
					{
						notificationId: notificationIds[1],
						userId,
						chatId: prefix + '-chat-b',
						text: 'two',
						status: 'pending',
						nextAttemptAt: due
					}
				])
				.returning({ id: telegramDeliveries.id });
			const deliveryIds = insertedDeliveries.map((row) => row.id);

			const limited = await flushTelegramQueue({
				maxIterations: 5,
				send: async () => {
					throw new TelegramApiError(429, 'Too Many Requests', 3);
				}
			});
			assert.equal(limited.rateLimited, true);
			assert.equal(limited.retried, 1);
			assert.equal(limited.sent, 0);
			assert.equal(limited.claimed, 1);
			const paused = await db
				.select()
				.from(telegramDeliveries)
				.where(inArray(telegramDeliveries.id, deliveryIds));
			assert.equal(paused.length, 2);
			assert.equal(
				paused.reduce((sum, row) => sum + row.attempts, 0),
				1
			);
			for (const row of paused) {
				assert.equal(row.status, 'pending');
				assert.equal(row.leaseOwner, null);
				if (row.attempts > 0) assert.match(row.lastError ?? '', /Too Many Requests/);
				else assert.equal(row.lastError, null);
				assert.ok(row.nextAttemptAt.getTime() >= Date.now() + 2_500);
			}

			// Simulate the next cron tick after retry_after elapsed.
			await db
				.update(telegramDeliveries)
				.set({ nextAttemptAt: new Date(Date.now() - 1_000) })
				.where(inArray(telegramDeliveries.id, deliveryIds));
			let sends = 0;
			const delivered = await flushTelegramQueue({
				maxIterations: 5,
				send: async () => {
					sends += 1;
					return 500 + sends;
				}
			});
			assert.equal(delivered.rateLimited, false);
			assert.equal(delivered.sent, 2);
			assert.equal(sends, 2);
			const sent = await db
				.select()
				.from(telegramDeliveries)
				.where(inArray(telegramDeliveries.id, deliveryIds));
			for (const row of sent) {
				assert.equal(row.status, 'sent');
				assert.equal(row.leaseOwner, null);
				assert.ok(row.telegramMessageId !== null);
				assert.ok(row.sentAt instanceof Date);
			}
		} finally {
			await db.delete(user).where(eq(user.id, userId));
		}
	}
);

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
