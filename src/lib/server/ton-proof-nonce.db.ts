import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const hasDatabase = Boolean(process.env.DATABASE_URL);

test(
	'TON proof nonce persists, is single-use and bound to the user',
	{ skip: hasDatabase ? false : 'DATABASE_URL is not set' },
	async () => {
		const { consumeTonProofNonce, issueTonProofNonce } =
			await import('$lib/server/ton-proof-nonce');
		const { db } = await import('$lib/server/db');
		const { tonProofNonces } = await import('$lib/server/db/schema');
		const { eq } = await import('drizzle-orm');
		const userA = 'test-ton-nonce-a-' + Date.now();
		const userB = 'test-ton-nonce-b-' + Date.now();
		try {
			const nonce = await issueTonProofNonce(userA);
			assert.equal(await consumeTonProofNonce(nonce, userA), true);
			assert.equal(await consumeTonProofNonce(nonce, userA), false);

			const other = await issueTonProofNonce(userA);
			assert.equal(await consumeTonProofNonce(other, userB), false);
			assert.equal(await consumeTonProofNonce(other, userA), false);

			const expired = await issueTonProofNonce(userA);
			await db
				.update(tonProofNonces)
				.set({ expiresAt: new Date(Date.now() - 1000) })
				.where(eq(tonProofNonces.nonce, expired));
			assert.equal(await consumeTonProofNonce(expired, userA), false);
			assert.equal(await consumeTonProofNonce('missing-' + nonce, userA), false);
		} finally {
			const { inArray } = await import('drizzle-orm');
			await db.delete(tonProofNonces).where(inArray(tonProofNonces.userId, [userA, userB]));
		}
	}
);

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
