import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { registerSvelteKitEnvHooks } from '../../test-env-hooks';

registerSvelteKitEnvHooks();

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbIt = (name: string, fn: () => Promise<void>) =>
	it(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);

function subscription(endpoint: string) {
	return {
		endpoint,
		keys: {
			p256dh: Buffer.alloc(65, 7).toString('base64url'),
			auth: Buffer.alloc(16, 9).toString('base64url')
		}
	};
}

function subscribeRequest(userId: string | null, body: unknown) {
	return {
		locals: {
			user: userId
				? {
						id: userId,
						name: 'Push Test User',
						createdAt: new Date('2025-01-01T00:00:00Z')
					}
				: null
		},
		request: new Request('https://example.test/api/push/subscribe', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body)
		})
	};
}

describe('POST /api/push/subscribe ownership and device limit (real route handler + PostgreSQL)', () => {
	dbIt(
		'does not re-bind an endpoint owned by another user, but keeps the same-user flow',
		async () => {
			const { db } = await import('$lib/server/db');
			const { pushSubscriptions } = await import('$lib/server/db/schema');
			const { user } = await import('$lib/server/db/auth.schema');
			const { eq } = await import('drizzle-orm');
			const { POST } = await import('./+server');
			const { removePushSubscription } = await import('$lib/server/push');

			const suffix = randomUUID().slice(0, 8);
			const ownerId = 'test-push-owner-' + suffix;
			const attackerId = 'test-push-attacker-' + suffix;
			const endpoint = 'https://push.apple.com/' + randomUUID();

			try {
				await db.insert(user).values([
					{
						id: ownerId,
						name: 'Push Owner',
						email: ownerId + '@example.test',
						emailVerified: true
					},
					{
						id: attackerId,
						name: 'Push Attacker',
						email: attackerId + '@example.test',
						emailVerified: true
					}
				]);

				const ownerResponse = await POST(
					subscribeRequest(ownerId, {
						subscription: subscription(endpoint),
						deviceKey: 'ownerdevicekey1234567890'
					}) as never
				);
				assert.equal(ownerResponse.status, 200);

				const attackerResponse = await POST(
					subscribeRequest(attackerId, {
						subscription: subscription(endpoint),
						deviceKey: 'attackerdevice123456789'
					}) as never
				);
				assert.equal(attackerResponse.status, 409);
				assert.deepEqual(await attackerResponse.json(), {
					error: 'Эта push-подписка уже привязана к другому аккаунту'
				});
				const [row] = await db
					.select({ userId: pushSubscriptions.userId })
					.from(pushSubscriptions)
					.where(eq(pushSubscriptions.endpoint, endpoint));
				assert.equal(row?.userId, ownerId);

				const ownerAgain = await POST(
					subscribeRequest(ownerId, {
						subscription: subscription(endpoint),
						deviceKey: 'ownerdevicekey1234567890',
						quiet: true
					}) as never
				);
				assert.equal(ownerAgain.status, 200);
				const body = await ownerAgain.json();
				assert.equal(body.ok, true);
				assert.equal(body.quiet, true);
				assert.equal(body.deviceCount, 1);
			} finally {
				await removePushSubscription(ownerId, endpoint).catch(() => 0);
				await db.delete(user).where(eq(user.id, ownerId));
				await db.delete(user).where(eq(user.id, attackerId));
			}
		}
	);

	dbIt('caps a user at 10 devices and allows updating an existing device', async () => {
		const { db } = await import('$lib/server/db');
		const { pushSubscriptions } = await import('$lib/server/db/schema');
		const { user } = await import('$lib/server/db/auth.schema');
		const { eq } = await import('drizzle-orm');
		const { POST } = await import('./+server');
		const { MAX_PUSH_DEVICES_PER_USER } = await import('$lib/server/push');

		const suffix = randomUUID().slice(0, 8);
		const userId = 'test-push-limit-' + suffix;
		const endpoints: string[] = [];
		try {
			await db.insert(user).values({
				id: userId,
				name: 'Push Limit User',
				email: userId + '@example.test',
				emailVerified: true
			});
			for (let i = 0; i < MAX_PUSH_DEVICES_PER_USER; i += 1) {
				const endpoint = 'https://push.apple.com/' + randomUUID();
				endpoints.push(endpoint);
				const response = await POST(
					subscribeRequest(userId, {
						subscription: subscription(endpoint),
						deviceKey: 'limitdevicekey' + String(i).padStart(4, '0') + suffix
					}) as never
				);
				assert.equal(response.status, 200, `device ${i} should be accepted`);
			}

			const overLimit = await POST(
				subscribeRequest(userId, {
					subscription: subscription('https://push.apple.com/' + randomUUID()),
					deviceKey: 'limitdevicekeyoverflow-' + suffix
				}) as never
			);
			assert.equal(overLimit.status, 409);
			assert.match((await overLimit.json()).error, /Достигнут лимит устройств/);
			// Subscriptions without deviceKey must not bypass the cap either.
			const overLimitLegacy = await POST(
				subscribeRequest(userId, {
					subscription: subscription('https://push.apple.com/' + randomUUID())
				}) as never
			);
			assert.equal(overLimitLegacy.status, 409);

			const existing = await POST(
				subscribeRequest(userId, {
					subscription: subscription(endpoints[0]!),
					deviceKey: 'limitdevicekey' + String(0).padStart(4, '0') + suffix,
					quiet: true
				}) as never
			);
			assert.equal(existing.status, 200);

			const rows = await db
				.select({ id: pushSubscriptions.id })
				.from(pushSubscriptions)
				.where(eq(pushSubscriptions.userId, userId));
			assert.equal(rows.length, MAX_PUSH_DEVICES_PER_USER);
		} finally {
			await db.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
			await db.delete(user).where(eq(user.id, userId));
		}
	});
});

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
