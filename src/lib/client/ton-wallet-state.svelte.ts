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
	const app = (appName ?? '').toLowerCase();
	if (app.includes('walt')) return 'walt';
	if (app.includes('telegram') || app === 'wallet') return 'telegram';
	return null;
}
