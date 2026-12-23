import { strings } from '$lib/shared/constants';

export interface TonProofPayload {
	timestamp: number;
	domain: { lengthBytes: number; value: string };
	payload: string;
	signature: string;
	stateInit?: string;
}

export interface LinkTonWalletResult {
	ok: boolean;
	status: number;
	error?: string;
}

async function postWallet(
	address: string,
	appName: string,
	proof: TonProofPayload
): Promise<Response> {
	return fetch('/api/user/wallets', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ address, appName, network: 'ton', proof })
	});
}

export async function linkTonWallet(
	address: string,
	appName: string,
	proof: TonProofPayload
): Promise<LinkTonWalletResult> {
	if (!address || !proof) {
		return { ok: false, status: 0, error: strings.helpers.walletNoProofError };
	}
	try {
		const response = await postWallet(address, appName, proof);
		if (response.ok) return { ok: true, status: response.status };
		let error: string = strings.helpers.walletVerifyFailedError;
		try {
			const data = (await response.json()) as { error?: string };
			if (data?.error) error = data.error;
		} catch {
			// Keep the generic message.
		}
		return { ok: false, status: response.status, error };
	} catch {
		return {
			ok: false,
			status: 0,
			error: strings.helpers.walletNetworkError
		};
	}
}
