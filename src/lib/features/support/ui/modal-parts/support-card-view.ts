import type { CryptoNetwork } from '$lib/shared/types';

export type SupportCardCenterLogo = 'gram' | 'network';
export type SupportCardWalletBrand = 'walt' | 'telegram' | null;

export interface SupportCardWalletAction {
	label: 'Walt' | 'Telegram';
	href: string;
}

export interface SupportCardTheme {
	flat?: boolean;
	colorFrom: string;
	colorTo: string;
	colorMid?: string;
	colorEnd?: string;
	accent: string;
}

export function compactCardValue(copyValue: string): string {
	return copyValue.replace(/\s+/g, '');
}

export function groupCardValue(compactValue: string): string[] {
	return compactValue.match(/.{1,4}/g) ?? [];
}

export function isTonCardTarget(
	centerLogo?: SupportCardCenterLogo,
	network?: CryptoNetwork
): boolean {
	return centerLogo === 'gram' || network === 'ton';
}

export function supportCardWalletAction(input: {
	tonTarget: boolean;
	connected: boolean;
	compactValue: string;
	brand: SupportCardWalletBrand;
}): SupportCardWalletAction | null {
	if (!input.tonTarget || !input.connected || !input.compactValue || !input.brand) return null;
	if (input.brand === 'walt') {
		return { label: 'Walt', href: 'https://t.me/walt/start?startapp=send' };
	}
	return {
		label: 'Telegram',
		href: `tg://sendgrams?to=${encodeURIComponent(input.compactValue)}`
	};
}

export function supportCardBackground({
	flat,
	colorFrom,
	colorTo,
	colorMid,
	colorEnd,
	accent
}: SupportCardTheme): string {
	if (flat) {
		return `linear-gradient(135deg, ${colorFrom}, ${colorMid ?? colorTo} 55%, ${colorTo})`;
	}
	return `radial-gradient(ellipse at 50% 30%, ${accent} 0%, transparent 58%), linear-gradient(145deg, ${colorFrom}, ${colorMid ?? colorTo} 55%, ${colorEnd ?? colorFrom})`;
}
