import { strings } from '$lib/shared/constants';
import { isTonManifestPayload } from './ton-wallet-view';

export type TonWalletFetch = typeof fetch;

export async function resolveTonManifestUrl(
	candidates: readonly string[],
	fetchImpl: TonWalletFetch = fetch,
	validate: (value: unknown) => boolean = isTonManifestPayload
): Promise<string> {
	for (const candidate of candidates) {
		try {
			const response = await fetchImpl(candidate, { cache: 'no-store' });
			if (!response.ok) continue;
			const manifest: unknown = await response.json();
			if (validate(manifest)) return candidate;
		} catch {
			// Try the next manifest URL.
		}
	}
	return candidates[0] ?? '';
}

export async function requestTonProofNonce(fetchImpl: TonWalletFetch = fetch): Promise<string> {
	const response = await fetchImpl('/api/user/wallets/proof', {
		headers: { Accept: 'application/json' }
	});
	const data = (await response.json().catch(() => null)) as { nonce?: unknown } | null;
	if (!response.ok || typeof data?.nonce !== 'string' || !data.nonce) {
		throw new Error(strings.support.tonProofSignInError);
	}
	return data.nonce;
}

export async function fetchTonWalletVerified(
	address: string,
	fetchImpl: TonWalletFetch = fetch
): Promise<boolean | null> {
	try {
		const response = await fetchImpl('/api/user/wallets', {
			headers: { Accept: 'application/json' }
		});
		if (!response.ok) return null;
		const data = (await response.json()) as {
			wallets?: Array<{ address?: string; verified?: boolean }>;
		};
		return Boolean(data.wallets?.some((item) => item.address === address && item.verified));
	} catch {
		// Offline: keep the current verification state and offer the button.
		return null;
	}
}
