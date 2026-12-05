export interface ConnectedTonWalletState {
	connected: boolean;
	address: string | null;
	appName: string | null;
}

export const tonWalletState = $state<ConnectedTonWalletState>({
	connected: false,
	address: null,
	appName: null
});

export function updateTonWallet(wallet: { address: string; appName?: string | null } | null): void {
	tonWalletState.connected = Boolean(wallet?.address);
	tonWalletState.address = wallet?.address ?? null;
	tonWalletState.appName = wallet?.appName ?? null;
}

export type TonWalletBrand = 'telegram' | 'walt' | null;

export function tonWalletBrand(appName: string | null | undefined): TonWalletBrand {
	const app = (appName ?? '').trim().toLowerCase();
	// TonConnect reports Walt as `telegram-wallet` (the former Wallet in
	// Telegram), while Telegram Money reports `telegram`.
	if (app === 'telegram-wallet' || app === 'wallet' || app.includes('walt')) return 'walt';
	if (app.includes('telegram')) return 'telegram';
	return null;
}
