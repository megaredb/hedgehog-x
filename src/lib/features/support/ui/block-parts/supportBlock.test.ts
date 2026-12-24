import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '$lib/shared/constants';
import type { SiteBankCard, SiteCryptoWallet, SiteSupportSettings } from '$lib/shared/types';
import {
	EMPTY_SUPPORT_PAYMENT,
	TELEGRAM_WALLET_COLORS,
	bankCardBackground,
	bankCardPayment,
	hasBoostyLink,
	hasSupportWallet,
	hasTelegramWalletAddress,
	isVisibleCard,
	isVisibleWallet,
	supportCardNumberLabel,
	supportCardTitle,
	supportCards,
	supportSections,
	supportWallets,
	telegramWalletPayment,
	walletPayment
} from './supportBlock';

function card(overrides: Partial<SiteBankCard> = {}): SiteBankCard {
	return {
		enabled: true,
		brand: 'HEDGEHOG.INC',
		label: 'Сбербанк',
		number: '4817 7603 3434 7832',
		payUrl: '',
		qrUrl: '',
		colorFrom: '',
		colorMid: '',
		colorTo: '',
		...overrides
	};
}

function wallet(overrides: Partial<SiteCryptoWallet> = {}): SiteCryptoWallet {
	return {
		enabled: true,
		network: 'ton',
		coins: ['ton', 'usdt'],
		address: 'UQDemoWalletAddress',
		qrUrl: '',
		colorFrom: '',
		colorMid: '',
		colorTo: '',
		...overrides
	};
}

function support(overrides: Partial<SiteSupportSettings> = {}): SiteSupportSettings {
	return {
		boostyEnabled: false,
		boostyUrl: '',
		boostyTitle: '',
		boostyDescription: '',
		boostyCardLabel: '',
		broadcastBoostyEnabled: false,
		cards: [],
		broadcastCardsEnabled: false,
		wallets: [],
		telegramWalletEnabled: false,
		telegramWalletAddress: '',
		...overrides
	};
}

describe('support method filtering', () => {
	it('keeps cards that are enabled and have a number or a pay URL', () => {
		assert.equal(isVisibleCard(card()), true);
		assert.equal(isVisibleCard(card({ number: '', payUrl: 'https://pay.test/1' })), true);
		assert.equal(isVisibleCard(card({ number: '', payUrl: '' })), false);
		assert.equal(isVisibleCard(card({ enabled: false })), false);
		assert.equal(isVisibleCard(card({ enabled: false, number: '' })), false);
	});

	it('keeps wallets that are enabled and have a non-empty address', () => {
		assert.equal(isVisibleWallet(wallet()), true);
		assert.equal(isVisibleWallet(wallet({ address: '' })), false);
		assert.equal(isVisibleWallet(wallet({ enabled: false })), false);
		// The list filter matches the historical truthiness check (no trimming).
		assert.equal(isVisibleWallet(wallet({ address: '   ' })), true);
	});

	it('filters cards and wallets without changing order', () => {
		const cards = [
			card({ label: 'A' }),
			card({ label: 'B', enabled: false }),
			card({ label: 'C' })
		];
		const wallets = [
			wallet({ address: 'first' }),
			wallet({ address: '' }),
			wallet({ address: 'last' })
		];
		assert.deepEqual(
			supportCards(support({ cards })).map((item) => item.label),
			['A', 'C']
		);
		assert.deepEqual(
			supportWallets(support({ wallets })).map((item) => item.address),
			['first', 'last']
		);
	});

	it('exposes enabled sections in render order', () => {
		const sections = supportSections(
			support({
				boostyEnabled: true,
				boostyUrl: 'https://boosty.to/demo',
				telegramWalletEnabled: true,
				telegramWalletAddress: 'UQDemo',
				wallets: [wallet(), wallet({ enabled: false, address: 'hidden' })],
				cards: [card(), card({ enabled: false })]
			})
		);
		assert.equal(sections.boosty, true);
		assert.equal(sections.telegram, true);
		assert.equal(sections.wallets.length, 1);
		assert.equal(sections.cards.length, 1);
		assert.deepEqual(Object.keys(sections), ['boosty', 'telegram', 'wallets', 'cards']);
	});

	it('requires a URL / address for Boosty and Telegram', () => {
		assert.equal(hasBoostyLink(support({ boostyEnabled: true })), false);
		assert.equal(
			hasBoostyLink(support({ boostyEnabled: false, boostyUrl: 'https://boosty.to/demo' })),
			false
		);
		assert.equal(
			hasBoostyLink(support({ boostyEnabled: true, boostyUrl: 'https://boosty.to/demo' })),
			true
		);
		assert.equal(hasTelegramWalletAddress(support({ telegramWalletEnabled: true })), false);
		assert.equal(
			hasTelegramWalletAddress(
				support({ telegramWalletEnabled: true, telegramWalletAddress: 'UQDemo' })
			),
			true
		);
	});

	it('offers TON Connect only for a trimmed Telegram/crypto address', () => {
		assert.equal(hasSupportWallet(support()), false);
		assert.equal(
			hasSupportWallet(support({ telegramWalletEnabled: true, telegramWalletAddress: '  ' })),
			false
		);
		assert.equal(
			hasSupportWallet(support({ telegramWalletEnabled: true, telegramWalletAddress: ' UQ ' })),
			true
		);
		assert.equal(hasSupportWallet(support({ wallets: [wallet({ address: '   ' })] })), false);
		assert.equal(hasSupportWallet(support({ wallets: [wallet({ enabled: false })] })), false);
		assert.equal(hasSupportWallet(support({ wallets: [wallet()] })), true);
	});
});

describe('support labels', () => {
	it('falls back to the bank card title and QR hint', () => {
		assert.equal(supportCardTitle(card({ label: '' })), strings.support.bankCardFallback);
		assert.equal(supportCardTitle(card({ label: 'Т-Банк' })), 'Т-Банк');
		assert.equal(supportCardNumberLabel(card({ number: '' })), strings.support.openQrLabel);
		assert.equal(supportCardNumberLabel(card()), '4817 7603 3434 7832');
	});
});

describe('support card backgrounds', () => {
	it('builds the bank card gradient with legacy defaults', () => {
		assert.equal(
			bankCardBackground(card()),
			'linear-gradient(135deg, #0f172a, #1e3a8a 55%, #312e81)'
		);
		assert.equal(
			bankCardBackground(card({ colorFrom: '#111111', colorTo: '#333333' })),
			'linear-gradient(135deg, #111111, #333333 55%, #333333)'
		);
		assert.equal(
			bankCardBackground(card({ colorFrom: '#111111', colorMid: '#222222', colorTo: '#333333' })),
			'linear-gradient(135deg, #111111, #222222 55%, #333333)'
		);
	});
});

describe('support payment data', () => {
	it('starts from the shared empty QR sheet', () => {
		assert.equal(EMPTY_SUPPORT_PAYMENT.qrValue, '');
		assert.equal(EMPTY_SUPPORT_PAYMENT.copyLabel, strings.broadcasts.qrCopyLabel);
		assert.equal(EMPTY_SUPPORT_PAYMENT.title, strings.broadcasts.qrTitle);
		assert.equal(EMPTY_SUPPORT_PAYMENT.hint, strings.broadcasts.qrHint);
		assert.equal(EMPTY_SUPPORT_PAYMENT.colorFrom, TELEGRAM_WALLET_COLORS.from);
		assert.equal(EMPTY_SUPPORT_PAYMENT.colorTo, TELEGRAM_WALLET_COLORS.end);
	});

	it('builds the Telegram wallet payment', () => {
		assert.deepEqual(telegramWalletPayment('UQTelegram'), {
			qrValue: 'UQTelegram',
			copyValue: 'UQTelegram',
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
		});
	});

	it('builds the crypto wallet payment from wallet fields', () => {
		const source = wallet({ network: 'ethereum', coins: ['eth', 'usdt'] });
		assert.deepEqual(walletPayment(source), {
			qrValue: source.address,
			copyValue: source.address,
			copyLabel: strings.broadcasts.qrCopyAddressLabel,
			title: 'Ethereum',
			hint: strings.broadcasts.qrWalletHint,
			colorFrom: '#E8E1F2',
			colorMid: '#E8E1F2',
			colorTo: '#E8E1F2',
			accent: '#AAB8FF',
			flat: true,
			light: true,
			marqueeRepeat: 2,
			coins: source.coins,
			centerLogo: 'network',
			network: 'ethereum'
		});
		const custom = wallet({ colorFrom: '#111111', colorMid: '#222222', colorTo: '#333333' });
		assert.equal(walletPayment(custom).colorFrom, '#111111');
		assert.equal(walletPayment(custom).colorMid, '#222222');
		assert.equal(walletPayment(custom).colorTo, '#333333');
	});

	it('builds the bank card payment, preferring payUrl for the QR value', () => {
		const source = card({
			payUrl: 'https://pay.test/1',
			colorFrom: '#111111',
			colorMid: '#222222',
			colorTo: '#333333'
		});
		assert.deepEqual(bankCardPayment(source), {
			qrValue: 'https://pay.test/1',
			copyValue: source.number,
			copyLabel: strings.support.copyCardLabel,
			title: 'Сбербанк',
			hint: strings.support.copyCardHint,
			colorFrom: '#111111',
			colorMid: '#222222',
			colorTo: '#333333',
			accent: '#333333',
			marqueeRepeat: 3
		});
		assert.equal(bankCardPayment(card()).qrValue, '4817 7603 3434 7832');
		assert.equal(bankCardPayment(card({ label: '' })).title, strings.support.bankCardFallback);
		const fallback = bankCardPayment(card());
		assert.equal(fallback.colorFrom, '#0f172a');
		assert.equal(fallback.colorMid, '#1e3a8a');
		assert.equal(fallback.colorTo, '#312e81');
		assert.equal(fallback.accent, '#312e81');
	});
});
