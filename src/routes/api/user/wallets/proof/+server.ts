import { json } from '@sveltejs/kit';
import { issueTonProofNonce, TON_PROOF_COOKIE } from '$lib/server/ton-proof-nonce';
import { createRateLimiter } from '$lib/server/rate-limit';
import type { RequestHandler } from './$types';

const proofRateLimiter = createRateLimiter(30, 60 * 60 * 1000, { maxEntries: 2_000 });

export const GET: RequestHandler = async ({ locals, cookies, url }) => {
	if (!locals.user) return json({ error: 'Unauthorized' }, { status: 401 });
	if (!proofRateLimiter.allow(locals.user.id)) {
		return json({ error: 'Слишком много попыток. Попробуйте позже.' }, { status: 429 });
	}
	const nonce = await issueTonProofNonce(locals.user.id);
	cookies.set(TON_PROOF_COOKIE, nonce, {
		path: '/api/user/wallets',
		httpOnly: true,
		sameSite: 'lax',
		secure: url.protocol === 'https:',
		maxAge: 300
	});
	return json({ nonce }, { headers: { 'Cache-Control': 'private, no-store' } });
};
