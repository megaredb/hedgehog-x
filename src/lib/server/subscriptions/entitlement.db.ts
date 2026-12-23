import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const hasDatabase = Boolean(process.env.DATABASE_URL);

test(
	'entitlement: manual grant, block, revoke and restore',
	{ skip: hasDatabase ? false : 'DATABASE_URL is not set' },
	async () => {
		const { db } = await import('$lib/server/db');
		const { user } = await import('$lib/server/db/auth.schema');
		const { eq } = await import('drizzle-orm');
		const {
			getSubscriptionSummary,
			getSubscriptionSummaries,
			grantManual,
			revokeManual,
			restoreSubscription,
			setBlocked
		} = await import('$lib/server/subscriptions/entitlement');

		const id = 'test-entitlement-' + Date.now();
		const adminId = id + '-admin';
		const now = new Date('2026-01-01T00:00:00.000Z');
		try {
			await db.insert(user).values([
				{ id, name: 'Entitlement Test', email: id + '@example.test', emailVerified: true },
				{
					id: adminId,
					name: 'Entitlement Admin',
					email: adminId + '@example.test',
					emailVerified: true,
					role: 'admin'
				}
			]);

			const grant = await grantManual({
				userId: id,
				adminUserId: adminId,
				days: 10,
				pricePerDay: 10,
				now
			});
			assert.equal(grant.isLifetime, false);
			assert.ok(grant.expiresAt && grant.expiresAt > now);

			const active = await getSubscriptionSummary(id, new Date(now.getTime() + 86_400_000));
			assert.equal(active.active, true);
			assert.equal(active.blocked, false);
			assert.equal(active.revoked, false);

			const batch = await getSubscriptionSummaries([id], new Date(now.getTime() + 86_400_000));
			assert.equal(batch.get(id)?.active, true);

			await setBlocked(id, true, adminId, 'test block', now);
			const blocked = await getSubscriptionSummary(id, new Date(now.getTime() + 86_400_000));
			assert.equal(blocked.active, false);
			assert.equal(blocked.blocked, true);
			assert.equal(blocked.blockedReason, 'test block');

			await setBlocked(id, false, adminId, null, now);
			const unblocked = await getSubscriptionSummary(id, new Date(now.getTime() + 86_400_000));
			assert.equal(unblocked.active, true);
			assert.equal(unblocked.blocked, false);

			assert.equal(await revokeManual(id, adminId, 'test revoke', now), true);
			const revoked = await getSubscriptionSummary(id, new Date(now.getTime() + 86_400_000));
			assert.equal(revoked.active, false);
			assert.equal(revoked.revoked, true);

			assert.equal(await restoreSubscription(id, adminId, 'test restore', now), true);
			const restored = await getSubscriptionSummary(id, new Date(now.getTime() + 86_400_000));
			assert.equal(restored.active, true);
			assert.equal(restored.revoked, false);
		} finally {
			await db.delete(user).where(eq(user.id, id));
			await db.delete(user).where(eq(user.id, adminId));
		}
	}
);

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
