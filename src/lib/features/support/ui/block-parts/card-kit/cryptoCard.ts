import {
	CRYPTO_NETWORK_COLORS,
	CRYPTO_NETWORK_LABELS,
	type SiteCryptoWallet
} from '$lib/shared/types';

export function supportWalletTitle(wallet: Pick<SiteCryptoWallet, 'network'>): string {
	return CRYPTO_NETWORK_LABELS[wallet.network];
}

export function cryptoWalletBackground(
	wallet: Pick<SiteCryptoWallet, 'network' | 'colorFrom' | 'colorMid' | 'colorTo'>
): string {
	const palette = CRYPTO_NETWORK_COLORS[wallet.network];
	return `linear-gradient(135deg, ${wallet.colorFrom || palette.card}, ${wallet.colorMid || palette.card} 55%, ${wallet.colorTo || palette.card})`;
}
