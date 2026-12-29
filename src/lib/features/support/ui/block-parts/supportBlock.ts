import { strings } from '$lib/shared/constants';
import {
	CRYPTO_NETWORK_COLORS,
	CRYPTO_NETWORK_LABELS,
	type CryptoCoin,
	type CryptoNetwork,
	type SiteBankCard,
	type SiteCryptoWallet,
	type SiteSupportSettings
} from '$lib/shared/types';

/** Props of SupportCardModal: a QR payment sheet built from one support method. */
export interface SupportPaymentData {
	qrValue: string;
	copyValue: string;
	copyLabel: string;
	title: string;
	hint: string;
	colorFrom: string;
	colorTo: string;
	colorMid?: string;
	colorEnd?: string;
	accent: string;
	flat?: boolean;
	light?: boolean;
	marqueeRepeat?: number;
	coins?: CryptoCoin[];
	centerLogo?: 'gram' | 'network';
	network?: CryptoNetwork;
}

export const TELEGRAM_WALLET_COLORS = {
	from: '#0b84ff',
	mid: '#2d9cff',
	end: '#087cf5',
	accent: '#55b7ff'
} as const;

const BANK_CARD_DEFAULTS = {
	from: '#0f172a',
	mid: '#1e3a8a',
	to: '#312e81'
} as const;

export const EMPTY_SUPPORT_PAYMENT: SupportPaymentData = {
	qrValue: '',
	copyValue: '',
	copyLabel: strings.broadcasts.qrCopyLabel,
	title: strings.broadcasts.qrTitle,
	hint: strings.broadcasts.qrHint,
	colorFrom: TELEGRAM_WALLET_COLORS.from,
	colorTo: TELEGRAM_WALLET_COLORS.end,
	accent: TELEGRAM_WALLET_COLORS.accent
};

type SupportMethodSource = Pick<
	SiteSupportSettings,
	| 'boostyEnabled'
	| 'boostyUrl'
	| 'telegramWalletEnabled'
	| 'telegramWalletAddress'
	| 'wallets'
	| 'cards'
>;

export function hasBoostyLink(
	support: Pick<SupportMethodSource, 'boostyEnabled' | 'boostyUrl'>
): boolean {
	return support.boostyEnabled && Boolean(support.boostyUrl);
}

export function hasTelegramWalletAddress(
	support: Pick<SupportMethodSource, 'telegramWalletEnabled' | 'telegramWalletAddress'>
): boolean {
	return support.telegramWalletEnabled && Boolean(support.telegramWalletAddress);
}

export function isVisibleWallet(wallet: SiteCryptoWallet): boolean {
	return wallet.enabled && Boolean(wallet.address);
}

export function isVisibleCard(card: SiteBankCard): boolean {
	return card.enabled && Boolean(card.number || card.payUrl);
}

export function supportWallets(support: Pick<SupportMethodSource, 'wallets'>): SiteCryptoWallet[] {
	return support.wallets.filter(isVisibleWallet);
}

export function supportCards(support: Pick<SupportMethodSource, 'cards'>): SiteBankCard[] {
	return support.cards.filter(isVisibleCard);
}

/** TON Connect is offered only when a Telegram or crypto wallet can receive support. */
export function hasSupportWallet(
	support: Pick<SupportMethodSource, 'telegramWalletEnabled' | 'telegramWalletAddress' | 'wallets'>
): boolean {
	return (
		Boolean(support.telegramWalletEnabled && support.telegramWalletAddress.trim()) ||
		support.wallets.some((wallet) => wallet.enabled && Boolean(wallet.address.trim()))
	);
}

export interface SupportSections {
	boosty: boolean;
	telegram: boolean;
	wallets: SiteCryptoWallet[];
	cards: SiteBankCard[];
}

/** Enabled methods in the order SupportBlock renders them. */
export function supportSections(support: SupportMethodSource): SupportSections {
	return {
		boosty: hasBoostyLink(support),
		telegram: hasTelegramWalletAddress(support),
		wallets: supportWallets(support),
		cards: supportCards(support)
	};
}

export function supportCardTitle(card: Pick<SiteBankCard, 'label'>): string {
	return card.label || strings.support.bankCardFallback;
}

export function supportCardNumberLabel(card: Pick<SiteBankCard, 'number'>): string {
	return card.number || strings.support.openQrLabel;
}

export function bankCardBackground(
	card: Pick<SiteBankCard, 'colorFrom' | 'colorMid' | 'colorTo'>
): string {
	return `linear-gradient(135deg, ${card.colorFrom || BANK_CARD_DEFAULTS.from}, ${card.colorMid || card.colorTo || BANK_CARD_DEFAULTS.mid} 55%, ${card.colorTo || BANK_CARD_DEFAULTS.to})`;
}

export function telegramWalletPayment(address: string): SupportPaymentData {
	return {
		qrValue: address,
		copyValue: address,
		copyLabel: strings.broadcasts.qrCopyAddressLabel,
		title: 'Telegram',
		hint: strings.broadcasts.qrAddressHint,
		colorFrom: TELEGRAM_WALLET_COLORS.from,
		colorMid: TELEGRAM_WALLET_COLORS.mid,
		colorEnd: TELEGRAM_WALLET_COLORS.end,
		colorTo: TELEGRAM_WALLET_COLORS.mid,
		accent: TELEGRAM_WALLET_COLORS.accent,
		marqueeRepeat: 2,
		centerLogo: 'gram'
	};
}

export function walletPayment(wallet: SiteCryptoWallet): SupportPaymentData {
	const palette = CRYPTO_NETWORK_COLORS[wallet.network];
	return {
		qrValue: wallet.address,
		copyValue: wallet.address,
		copyLabel: strings.broadcasts.qrCopyAddressLabel,
		title: CRYPTO_NETWORK_LABELS[wallet.network],
		hint: strings.broadcasts.qrWalletHint,
		colorFrom: wallet.colorFrom || palette.card,
		colorMid: wallet.colorMid || palette.card,
		colorTo: wallet.colorTo || palette.card,
		accent: palette.accent,
		flat: true,
		light: true,
		marqueeRepeat: 2,
		coins: wallet.coins,
		centerLogo: 'network',
		network: wallet.network
	};
}

export function bankCardPayment(card: SiteBankCard): SupportPaymentData {
	return {
		qrValue: card.payUrl || card.number,
		copyValue: card.number,
		copyLabel: strings.support.copyCardLabel,
		title: supportCardTitle(card),
		hint: strings.support.copyCardHint,
		colorFrom: card.colorFrom || BANK_CARD_DEFAULTS.from,
		colorMid: card.colorMid || card.colorTo || BANK_CARD_DEFAULTS.mid,
		colorTo: card.colorTo || BANK_CARD_DEFAULTS.to,
		accent: card.colorTo || BANK_CARD_DEFAULTS.to,
		marqueeRepeat: 3
	};
}
