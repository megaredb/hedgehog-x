import { json } from '@sveltejs/kit';
import { issueTonProofNonce, TON_PROOF_COOKIE } from '$lib/server/ton-proof-nonce';
import type { RequestHandler } from './$types';

const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_MAX = 30;
const rate = new Map<string, { count: number; resetAt: number }>();

function allowed(userId: string): boolean {
	const now = Date.now();
	const bucket = rate.get(userId);
	if (!bucket || bucket.resetAt <= now) {
		rate.set(userId, { count: 1, resetAt: now + RATE_WINDOW_MS });
		return true;
	}
	if (bucket.count >= RATE_MAX) return false;
	bucket.count += 1;
	return true;
}

export const GET: RequestHandler = async ({ locals, cookies, url }) => {
	if (!locals.user) return json({ error: 'Unauthorized' }, { status: 401 });
	if (!allowed(locals.user.id)) {
		return json({ error: 'Слишком много попыток. Попробуйте позже.' }, { status: 429 });
	}
	const nonce = issueTonProofNonce(locals.user.id);
	cookies.set(TON_PROOF_COOKIE, nonce, {
		path: '/api/user/wallets',
		httpOnly: true,
		sameSite: 'lax',
		secure: url.protocol === 'https:',
		maxAge: 300
	});
	return json({ nonce });
};
