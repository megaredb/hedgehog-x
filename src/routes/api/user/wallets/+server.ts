import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { isUniqueViolation } from '$lib/server/db/errors';
import { userCryptoWallets } from '$lib/server/db/schema';
import { normalizeTonAddress } from '$lib/server/ton-address';
import { scanTonDonations } from '$lib/server/crypto-donations';
import { consumeTonProofNonce, TON_PROOF_COOKIE } from '$lib/server/ton-proof-nonce';
import { verifyTonProof, type TonProof } from '$lib/server/ton-proof';
import { createRateLimiter } from '$lib/server/rate-limit';
import { cacheHeaders } from '$lib/server/http-cache';
import { jsonError } from '$lib/server/http-json';
import { parseJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const walletBodySchema = z.looseObject({
	address: z.unknown().optional(),
	appName: z.unknown().optional(),
	network: z.unknown().optional(),
	proof: z.unknown().optional()
});

const walletRateLimiter = createRateLimiter(10, 60 * 60 * 1000, { maxEntries: 2_000 });

function allowWalletChange(userId: string): boolean {
	return walletRateLimiter.allow(userId);
}

function isTonProof(value: unknown): value is TonProof {
	if (!value || typeof value !== 'object') return false;
	const proof = value as Record<string, unknown>;
	const domain = proof.domain as Record<string, unknown> | undefined;
	return (
		(typeof proof.timestamp === 'number' || typeof proof.timestamp === 'string') &&
		typeof proof.payload === 'string' &&
		typeof proof.signature === 'string' &&
		Boolean(domain) &&
		typeof domain?.value === 'string' &&
		typeof domain?.lengthBytes === 'number'
	);
}

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return jsonError(401, 'unauthorized', 'Unauthorized');
	}
	const rows = await db
		.select({
			address: userCryptoWallets.address,
			network: userCryptoWallets.network,
			appName: userCryptoWallets.appName,
			verifiedAt: userCryptoWallets.verifiedAt
		})
		.from(userCryptoWallets)
		.where(eq(userCryptoWallets.userId, locals.user.id));
	return json(
		{ wallets: rows.map((row) => ({ ...row, verified: Boolean(row.verifiedAt) })) },
		{ headers: cacheHeaders('privateNoStore') }
	);
};

export const POST: RequestHandler = async ({ request, locals, cookies, url }) => {
	if (!locals.user) return jsonError(401, 'unauthorized', 'Unauthorized');
	if (!allowWalletChange(locals.user.id)) {
		return jsonError(429, 'rate_limited', 'Слишком много попыток. Попробуйте позже.');
	}
	const parsed = await parseJsonBody(request, walletBodySchema);
	if (!parsed.ok) return parsed.response;
	const body = parsed.data;
	const address = typeof body.address === 'string' ? body.address.trim() : '';
	const raw = normalizeTonAddress(address);
	if (!raw) return jsonError(400, 'invalid_address', 'Некорректный TON-адрес');
	const appName =
		typeof body.appName === 'string' ? body.appName.trim().slice(0, 64) : 'TON Connect';
	const network = typeof body.network === 'string' ? body.network.slice(0, 16) : 'ton';
	if (network !== 'ton') return jsonError(400, 'unsupported_network', 'Поддерживается только TON');

	const nonce = cookies.get(TON_PROOF_COOKIE);
	const proof = body.proof;
	if (!nonce || !isTonProof(proof) || proof.payload !== nonce) {
		cookies.delete(TON_PROOF_COOKIE, { path: '/api/user/wallets' });
		return jsonError(400, 'proof_required', 'Требуется подтверждение владения кошельком');
	}
	// Single-use nonce: burn it before verification so a failed attempt cannot
	// be replayed, and a successful one cannot be used twice.
	const nonceValid = await consumeTonProofNonce(nonce, locals.user.id);
	cookies.delete(TON_PROOF_COOKIE, { path: '/api/user/wallets' });
	if (!nonceValid) {
		return jsonError(400, 'proof_expired', 'Подтверждение устарело. Попробуйте ещё раз.');
	}
	const verification = await verifyTonProof({
		addressRaw: raw,
		proof,
		expectedDomain: url.host
	});
	if (!verification.ok) {
		return jsonError(400, 'proof_invalid', 'Не удалось подтвердить владение кошельком');
	}

	const verifiedAt = new Date();
	const [existing] = await db
		.select({ id: userCryptoWallets.id, userId: userCryptoWallets.userId })
		.from(userCryptoWallets)
		.where(eq(userCryptoWallets.addressRaw, raw))
		.limit(1);
	if (existing && existing.userId !== locals.user.id) {
		return jsonError(409, 'wallet_linked', 'Этот кошелёк уже привязан к другому аккаунту');
	}
	if (existing) {
		await db
			.update(userCryptoWallets)
			.set({ address, appName, verifiedAt })
			.where(eq(userCryptoWallets.id, existing.id));
		void scanTonDonations().catch(() => {});
		return json({ ok: true, linked: true, verified: true });
	}
	try {
		await db.insert(userCryptoWallets).values({
			userId: locals.user.id,
			address,
			addressRaw: raw,
			network: 'ton',
			appName,
			verifiedAt
		});
	} catch (err) {
		if (isUniqueViolation(err)) {
			return jsonError(409, 'wallet_linked', 'Этот кошелёк уже привязан к другому аккаунту');
		}
		throw err;
	}
	void scanTonDonations().catch(() => {});
	return json(
		{ ok: true, linked: true, verified: true },
		{ headers: cacheHeaders('privateNoStore') }
	);
};
