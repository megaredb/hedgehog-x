import { randomBytes } from 'node:crypto';

export const TON_PROOF_COOKIE = 'ton_proof_nonce';
const TTL_MS = 5 * 60 * 1000;
const MAX_PENDING = 10_000;

const pending = new Map<string, { userId: string; expiresAt: number }>();

function cleanup(now = Date.now()): void {
	for (const [nonce, entry] of pending) {
		if (entry.expiresAt <= now) pending.delete(nonce);
	}
	if (pending.size >= MAX_PENDING) {
		const oldest = pending.keys().next().value;
		if (oldest) pending.delete(oldest);
	}
}

export function issueTonProofNonce(userId: string): string {
	cleanup();
	const nonce = randomBytes(32).toString('hex');
	pending.set(nonce, { userId, expiresAt: Date.now() + TTL_MS });
	return nonce;
}

/** Single-use: the nonce is removed even when the proof later fails. */
export function consumeTonProofNonce(nonce: string, userId: string): boolean {
	const entry = pending.get(nonce);
	if (!entry) return false;
	pending.delete(nonce);
	return entry.userId === userId && entry.expiresAt > Date.now();
}
