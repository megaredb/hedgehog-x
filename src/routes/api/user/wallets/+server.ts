import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { userCryptoWallets } from '$lib/server/db/schema';
import { normalizeTonAddress } from '$lib/server/ton-address';
import { scanTonDonations } from '$lib/server/crypto-donations';
import type { RequestHandler } from './$types';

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
