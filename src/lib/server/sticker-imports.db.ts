import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const hasDatabase = Boolean(process.env.DATABASE_URL);

test(
	'sticker imports: one DB lease per pack, expired leases are reclaimed with the stored requester',
	{ skip: hasDatabase ? false : 'DATABASE_URL is not set' },
	async () => {
		const { acquireTelegramStickerImportLease, TELEGRAM_STICKER_IMPORT_LEASE_MS } =
			await import('$lib/server/broadcast-sticker-imports');
		const { db } = await import('$lib/server/db');
		const { broadcastStickerPacks } = await import('$lib/server/db/schema');
		const { eq } = await import('drizzle-orm');
		const packId = 'test-sticker-pack-' + Date.now();
		const now = new Date();
		try {
			await db.insert(broadcastStickerPacks).values({
				id: packId,
				title: 'Test pack',
				source: 'telegram',
				telegramSetName: 'test_set_' + Date.now(),
				importState: 'importing',
				importLeaseOwner: 'dead-worker',
				importLeaseExpiresAt: new Date(now.getTime() - 1_000),
				importUploadedBy: 'admin-1'
			});
			const first = await acquireTelegramStickerImportLease(packId, null, now);
			assert.ok(first);
			assert.equal(first.uploadedBy, 'admin-1');
			assert.ok(first.leaseOwner.startsWith('sticker-'));
			const [row] = await db
				.select()
				.from(broadcastStickerPacks)
				.where(eq(broadcastStickerPacks.id, packId));
			assert.equal(row?.importLeaseOwner, first.leaseOwner);
			assert.ok((row?.importLeaseExpiresAt?.getTime() ?? 0) > now.getTime());
			assert.equal(
				(
					await db.select().from(broadcastStickerPacks).where(eq(broadcastStickerPacks.id, packId))
				)[0]?.importLeaseExpiresAt?.getTime(),
				now.getTime() + TELEGRAM_STICKER_IMPORT_LEASE_MS
			);
			// A second worker cannot take an active lease.
			assert.equal(
				await acquireTelegramStickerImportLease(packId, null, new Date(now.getTime() + 1_000)),
				null
			);
			// After expiry the lease can be taken again; a new requester replaces the old one.
			const afterExpiry = new Date(now.getTime() + TELEGRAM_STICKER_IMPORT_LEASE_MS + 1_000);
			const second = await acquireTelegramStickerImportLease(packId, 'admin-2', afterExpiry);
			assert.ok(second);
			assert.notEqual(second.leaseOwner, first.leaseOwner);
			assert.equal(second.uploadedBy, 'admin-2');
			// Non-importing packs are claimable immediately (resume of a failed import).
			await db
				.update(broadcastStickerPacks)
				.set({ importState: 'failed' })
				.where(eq(broadcastStickerPacks.id, packId));
			assert.ok(await acquireTelegramStickerImportLease(packId, null, afterExpiry));
		} finally {
			await db.delete(broadcastStickerPacks).where(eq(broadcastStickerPacks.id, packId));
		}
	}
);

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
