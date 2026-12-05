const PENDING_KEY = 'hedgehog:pending-ton-wallets';

export interface PendingTonWallet {
	address: string;
	appName: string;
}

function readPending(): PendingTonWallet[] {
	if (typeof localStorage === 'undefined') return [];
	try {
		const parsed = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]');
		return Array.isArray(parsed)
			? parsed.filter(
					(item): item is PendingTonWallet =>
						Boolean(item) && typeof item.address === 'string' && typeof item.appName === 'string'
				)
			: [];
	} catch {
		return [];
	}
}

function writePending(items: PendingTonWallet[]): void {
	if (typeof localStorage === 'undefined') return;
	try {
		localStorage.setItem(PENDING_KEY, JSON.stringify(items));
	} catch {
		// Storage can be unavailable.
	}
}

function rememberPending(address: string, appName: string): void {
	const items = readPending().filter((item) => item.address !== address);
	items.push({ address, appName });
	writePending(items);
}

function forgetPending(address: string): void {
	writePending(readPending().filter((item) => item.address !== address));
}

async function postWallet(address: string, appName: string): Promise<Response> {
	return fetch('/api/user/wallets', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ address, appName, network: 'ton' })
	});
}

export async function linkTonWallet(address: string, appName: string): Promise<void> {
	if (!address) return;
	try {
		const response = await postWallet(address, appName);
		if (response.ok) {
			forgetPending(address);
			return;
		}
		if (response.status === 401) rememberPending(address, appName);
		if (response.status === 409) forgetPending(address);
	} catch {
		rememberPending(address, appName);
	}
}

export async function flushPendingTonWallets(): Promise<void> {
	if (typeof navigator !== 'undefined' && !navigator.onLine) return;
	for (const item of readPending()) {
		try {
			const response = await postWallet(item.address, item.appName);
			if (response.ok) forgetPending(item.address);
			else if (response.status === 401) return;
			else if (response.status === 409) forgetPending(item.address);
		} catch {
			return;
		}
	}
}
