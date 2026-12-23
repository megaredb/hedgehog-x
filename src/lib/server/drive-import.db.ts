import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const hasDatabase = Boolean(process.env.DATABASE_URL);

test(
	'drive imports: queued jobs and expired leases are claimed atomically by one worker',
	{ skip: hasDatabase ? false : 'DATABASE_URL is not set' },
	async () => {
		const { claimNextDriveImportJob } = await import('$lib/server/drive/import');
		const { db } = await import('$lib/server/db');
		const { user } = await import('$lib/server/db/auth.schema');
		const { driveImportJobs } = await import('$lib/server/db/schema');
		const { inArray } = await import('drizzle-orm');
		const prefix = 'test-drive-' + Date.now();
		const userA = prefix + '-a';
		const userB = prefix + '-b';
		const now = new Date();
		const item = (fileId: string, status: 'pending' | 'done' | 'downloading' | 'saving') => ({
			fileId,
			name: fileId + '.mp3',
			size: 1_000,
			chapterNumber: 1,
			title: 'Глава',
			action: 'create' as const,
			status,
			bytesDone: status === 'done' ? 1_000 : status === 'downloading' ? 300 : 0,
			error: null,
			chapterId: null
		});
		try {
			await db.insert(user).values([
				{ id: userA, name: 'Drive A', email: userA + '@example.test', emailVerified: true },
				{ id: userB, name: 'Drive B', email: userB + '@example.test', emailVerified: true }
			]);
			const queuedId = prefix + '-queued';
			const staleId = prefix + '-stale';
			const startedAt = new Date(now.getTime() - 5_000);
			await db.insert(driveImportJobs).values([
				{
					id: queuedId,
					ownerId: userA,
					folderId: 'folder-a',
					volumeId: 'volume-a',
					bookId: 'book-a',
					status: 'queued',
					maxBytes: 10_000,
					items: [item('file-a', 'pending')],
					createdAt: new Date(now.getTime() - 2_000)
				},
				{
					id: staleId,
					ownerId: userB,
					folderId: 'folder-b',
					volumeId: 'volume-b',
					bookId: 'book-b',
					status: 'running',
					maxBytes: 10_000,
					items: [
						item('file-done', 'done'),
						item('file-downloading', 'downloading'),
						item('file-saving', 'saving')
					],
					leaseOwner: 'dead-worker',
					leaseExpiresAt: new Date(now.getTime() - 1_000),
					startedAt,
					createdAt: new Date(now.getTime() - 3_000)
				}
			]);

			const [first, second] = await Promise.all([
				claimNextDriveImportJob(now),
				claimNextDriveImportJob(now)
			]);
			assert.ok(first && second);
			assert.notEqual(first.id, second.id);
			assert.deepEqual([first.id, second.id].sort(), [queuedId, staleId].sort());
			const claimedQueued = first.id === queuedId ? first : second;
			const claimedStale = first.id === staleId ? first : second;
			assert.equal(claimedQueued.startedAt, now.getTime());
			assert.equal(claimedQueued.items[0]?.status, 'pending');
			assert.ok(claimedQueued.leaseOwner?.startsWith('drive-'));
			assert.ok((claimedQueued.leaseExpiresAt ?? 0) > now.getTime());

			assert.equal(claimedStale.status, 'running');
			assert.equal(claimedStale.startedAt, startedAt.getTime());
			assert.equal(claimedStale.items[0]?.status, 'done');
			assert.equal(claimedStale.items[0]?.bytesDone, 1_000);
			assert.equal(claimedStale.items[1]?.status, 'pending');
			assert.equal(claimedStale.items[1]?.bytesDone, 0);
			assert.equal(claimedStale.items[2]?.status, 'pending');
			assert.ok(claimedStale.items[2]?.bytesDone === 0);

			assert.equal(await claimNextDriveImportJob(now), null);
		} finally {
			await db.delete(user).where(inArray(user.id, [userA, userB]));
		}
	}
);

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
