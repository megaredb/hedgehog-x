import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { userCryptoWallets } from '$lib/server/db/schema';
import { normalizeTonAddress } from '$lib/server/ton-address';
import { scanTonDonations } from '$lib/server/crypto-donations';
import type { RequestHandler } from './$types';

const WALLET_RATE_WINDOW_MS = 60 * 60 * 1000;
const WALLET_RATE_MAX = 10;
const walletRate = new Map<string, { count: number; resetAt: number }>();

function allowWalletChange(userId: string): boolean {
	const now = Date.now();
	const bucket = walletRate.get(userId);
	if (!bucket || bucket.resetAt <= now) {
		walletRate.set(userId, { count: 1, resetAt: now + WALLET_RATE_WINDOW_MS });
		return true;
	}
	if (bucket.count >= WALLET_RATE_MAX) return false;
	bucket.count += 1;
	return true;
}

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) return json({ error: 'Unauthorized' }, { status: 401 });
	const rows = await db
		.select({
			address: userCryptoWallets.address,
			network: userCryptoWallets.network,
			appName: userCryptoWallets.appName
		})
		.from(userCryptoWallets)
		.where(eq(userCryptoWallets.userId, locals.user.id));
	return json({ wallets: rows });
};

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user) return json({ error: 'Unauthorized' }, { status: 401 });
	if (!allowWalletChange(locals.user.id)) {
		return json({ error: 'Слишком много попыток. Попробуйте позже.' }, { status: 429 });
	}
	let body: Record<string, unknown>;
	try {
		body = (await request.json()) as Record<string, unknown>;
	} catch {
		return json({ error: 'Invalid JSON' }, { status: 400 });
	}
	const address = typeof body.address === 'string' ? body.address.trim() : '';
	const raw = normalizeTonAddress(address);
	if (!raw) return json({ error: 'Некорректный TON-адрес' }, { status: 400 });
	const appName =
		typeof body.appName === 'string' ? body.appName.trim().slice(0, 64) : 'TON Connect';
	const network = typeof body.network === 'string' ? body.network.slice(0, 16) : 'ton';
	if (network !== 'ton') return json({ error: 'Поддерживается только TON' }, { status: 400 });

	const [existing] = await db
		.select({ id: userCryptoWallets.id, userId: userCryptoWallets.userId })
		.from(userCryptoWallets)
		.where(eq(userCryptoWallets.addressRaw, raw))
		.limit(1);
	if (existing && existing.userId !== locals.user.id) {
		return json({ error: 'Этот кошелёк уже привязан к другому аккаунту' }, { status: 409 });
	}
	if (existing) {
		await db
			.update(userCryptoWallets)
			.set({ address, appName })
			.where(eq(userCryptoWallets.id, existing.id));
		void scanTonDonations().catch(() => {});
		return json({ ok: true, linked: true });
	}
	try {
		await db.insert(userCryptoWallets).values({
			userId: locals.user.id,
			address,
			addressRaw: raw,
			network: 'ton',
			appName
		});
	} catch {
		return json({ error: 'Этот кошелёк уже привязан к другому аккаунту' }, { status: 409 });
	}
	void scanTonDonations().catch(() => {});
	return json({ ok: true, linked: true });
};
