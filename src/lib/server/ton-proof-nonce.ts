import { randomBytes } from 'node:crypto';
import { eq, lt } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { tonProofNonces } from '$lib/server/db/schema';

export const TON_PROOF_COOKIE = 'ton_proof_nonce';
export const TON_PROOF_NONCE_TTL_MS = 5 * 60 * 1000;

/**
 * Issues a short-lived TON proof nonce in PostgreSQL. The proof route can be
 * served by any instance and a restart does not drop outstanding nonces.
 */
export async function issueTonProofNonce(userId: string): Promise<string> {
	const nonce = randomBytes(32).toString('hex');
	const now = new Date();
	await db.delete(tonProofNonces).where(lt(tonProofNonces.expiresAt, now));
	await db.insert(tonProofNonces).values({
		nonce,
		userId,
		expiresAt: new Date(now.getTime() + TON_PROOF_NONCE_TTL_MS)
	});
	return nonce;
}

/**
 * Single-use: the row is deleted atomically even when the proof later fails or
 * arrives for another user, so a nonce can never be replayed.
 */
export async function consumeTonProofNonce(nonce: string, userId: string): Promise<boolean> {
	if (!nonce) return false;
	const [row] = await db
		.delete(tonProofNonces)
		.where(eq(tonProofNonces.nonce, nonce))
		.returning({ userId: tonProofNonces.userId, expiresAt: tonProofNonces.expiresAt });
	if (!row) return false;
	return row.userId === userId && row.expiresAt.getTime() > Date.now();
}
