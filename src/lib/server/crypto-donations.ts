import { and, eq, isNotNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { donationLedger, userCryptoWallets } from '$lib/server/db/schema';
import { donationLedgerValues } from '$lib/server/subscriptions/ledger';
import { loadSitePage } from '$lib/server/site-content';
import { normalizeTonAddress } from '$lib/server/ton-address';
import { createLogger } from '$lib/logger';

const log = createLogger('CryptoDonations');
const TONCENTER_URL = process.env.TONCENTER_API_URL ?? 'https://toncenter.com/api/v3';
const TONCENTER_KEY = process.env.TONCENTER_API_KEY ?? '';

interface TonMessage {
	hash?: string;
	source?: string | null;
	destination?: string | null;
	value?: string;
	created_at?: string;
	message_content?: { decoded?: { comment?: string } } | null;
}

interface TonTransaction {
	hash?: string;
	now?: number;
	in_msg?: TonMessage | null;
}

let rateCache: { value: number; at: number } | null = null;

async function getTonRubRate(): Promise<number> {
	const configured = Number(process.env.TON_RUB_RATE ?? 0);
	if (Number.isFinite(configured) && configured > 0) return configured;
	if (rateCache && Date.now() - rateCache.at < 10 * 60_000) return rateCache.value;
	try {
		const response = await fetch(
			'https://api.coingecko.com/api/v3/simple/price?ids=the-open-network&vs_currencies=rub',
			{ signal: AbortSignal.timeout(8_000), headers: { Accept: 'application/json' } }
		);
		if (!response.ok) return 0;
		const data = (await response.json()) as {
			'the-open-network'?: { rub?: number };
		};
		const value = Number(data['the-open-network']?.rub ?? 0);
		if (value > 0) {
			rateCache = { value, at: Date.now() };
			return value;
		}
	} catch (error) {
		log.warn('Failed to load TON/RUB rate:', error);
	}
	return 0;
}

async function fetchAddressTransactions(address: string, limit = 100): Promise<TonTransaction[]> {
	const url = new URL(`${TONCENTER_URL}/transactions`);
	url.searchParams.set('account', address);
	url.searchParams.set('limit', String(limit));
	url.searchParams.set('sort', 'desc');
	const headers: Record<string, string> = { Accept: 'application/json' };
	if (TONCENTER_KEY) headers['X-API-Key'] = TONCENTER_KEY;
	const response = await fetch(url, { signal: AbortSignal.timeout(15_000), headers });
	if (!response.ok) {
		log.warn(`TONCenter returned ${response.status} for ${address}`);
		return [];
	}
	const payload = (await response.json()) as { transactions?: TonTransaction[] };
	return Array.isArray(payload.transactions) ? payload.transactions : [];
}

export interface CryptoDonationScanResult {
	scannedAddresses: number;
	created: number;
}

export async function scanTonDonations(): Promise<CryptoDonationScanResult> {
	const [wallets, supportPage] = await Promise.all([
		db
			.select({ addressRaw: userCryptoWallets.addressRaw, userId: userCryptoWallets.userId })
			.from(userCryptoWallets)
			.where(and(eq(userCryptoWallets.network, 'ton'), isNotNull(userCryptoWallets.verifiedAt))),
		loadSitePage('support')
	]);
	if (wallets.length === 0) return { scannedAddresses: 0, created: 0 };

	const support = supportPage.data.support;
	if (!support) return { scannedAddresses: 0, created: 0 };

	const addresses = new Set<string>();
	if (support.telegramWalletEnabled && support.telegramWalletAddress) {
		const raw = normalizeTonAddress(support.telegramWalletAddress);
		if (raw) addresses.add(raw);
	}
	for (const wallet of support.wallets) {
		if (!wallet.enabled || wallet.network !== 'ton' || !wallet.address) continue;
		const raw = normalizeTonAddress(wallet.address);
		if (raw) addresses.add(raw);
	}
	if (addresses.size === 0) return { scannedAddresses: 0, created: 0 };

	const walletOwners = new Map(wallets.map((wallet) => [wallet.addressRaw, wallet.userId]));
	const transactionsByAddress = await Promise.all(
		[...addresses].map(async (address) => ({
			address,
			transactions: await fetchAddressTransactions(address)
		}))
	);

	const candidates: Array<{
		hash: string;
		userId: string;
		valueNano: number;
		memo: string | null;
		createdAt: Date;
	}> = [];
	for (const { address, transactions } of transactionsByAddress) {
		for (const transaction of transactions) {
			const message = transaction.in_msg;
			if (!message) continue;
			const source = normalizeTonAddress(message.source);
			const destination = normalizeTonAddress(message.destination);
			if (!source || destination !== address) continue;
			const userId = walletOwners.get(source);
			if (!userId) continue;
			const valueNano = Number(message.value ?? 0);
			if (!Number.isFinite(valueNano) || valueNano <= 0) continue;
			const hash = message.hash ?? transaction.hash;
			if (!hash) continue;
			const timestamp = Number(message.created_at ?? transaction.now ?? 0);
			const memo =
				typeof message.message_content?.decoded?.comment === 'string'
					? message.message_content.decoded.comment.trim().slice(0, 500)
					: '';
			candidates.push({
				hash,
				userId,
				valueNano,
				memo: memo || null,
				createdAt: new Date((timestamp > 0 ? timestamp : Math.floor(Date.now() / 1000)) * 1000)
			});
		}
	}
	if (candidates.length === 0) return { scannedAddresses: addresses.size, created: 0 };

	const rate = await getTonRubRate();
	if (rate <= 0) {
		log.warn('TON/RUB rate is unavailable; crypto donations were not credited');
		return { scannedAddresses: addresses.size, created: 0 };
	}

	const existingTonNotes = await db
		.select({ note: donationLedger.note })
		.from(donationLedger)
		.where(eq(donationLedger.source, 'ton'));
	const knownMemos = new Set(
		existingTonNotes.map((row) => row.note?.trim()).filter((note): note is string => Boolean(note))
	);

	let created = 0;
	for (const item of candidates) {
		const memo = item.memo;
		if (memo && [...knownMemos].some((note) => note.includes(memo))) continue;
		const amountRub = Math.floor((item.valueNano / 1_000_000_000) * rate);
		if (amountRub <= 0) continue;
		try {
			const result = await db
				.insert(donationLedger)
				.values(
					donationLedgerValues({
						userId: item.userId,
						amountRub,
						pricePerDay: null,
						createdAt: item.createdAt,
						source: 'ton',
						note: item.memo,
						idempotencyKey: `ton:${item.hash}`
					})
				)
				.onConflictDoNothing({ target: donationLedger.idempotencyKey })
				.returning({ id: donationLedger.id });
			if (result.length > 0) {
				created += 1;
				if (item.memo) knownMemos.add(item.memo);
			}
		} catch (error) {
			log.warn('Failed to credit crypto donation:', error);
		}
	}
	if (created > 0) log.info(`Credited ${created} crypto donation(s)`);
	return { scannedAddresses: addresses.size, created };
}

let started = false;

export function startCryptoDonationScanner(): void {
	if (started || typeof window !== 'undefined') return;
	started = true;
	const interval = Math.max(60_000, Number(process.env.CRYPTO_DONATIONS_POLL_MS ?? 120_000));
	const run = () =>
		void scanTonDonations().catch((error) => log.warn('Crypto donation scan failed:', error));
	setTimeout(run, 15_000).unref?.();
	setInterval(run, interval).unref?.();
}
