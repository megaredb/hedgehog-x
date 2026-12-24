import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { SiteCryptoWallet } from '$lib/shared/types';
import { cryptoWalletBackground, supportWalletTitle } from './cryptoCard';

function wallet(overrides: Partial<SiteCryptoWallet> = {}): SiteCryptoWallet {
	return {
		enabled: true,
		network: 'ton',
		coins: ['ton'],
		address: 'UQDemoWalletAddress',
		qrUrl: '',
		colorFrom: '',
		colorMid: '',
		colorTo: '',
		...overrides
	};
}

describe('crypto wallet card labels', () => {
	it('maps every crypto network to its label', () => {
		assert.equal(supportWalletTitle(wallet({ network: 'ton' })), 'TON');
		assert.equal(supportWalletTitle(wallet({ network: 'ethereum' })), 'Ethereum');
		assert.equal(supportWalletTitle(wallet({ network: 'bitcoin' })), 'Bitcoin');
		assert.equal(supportWalletTitle(wallet({ network: 'tron' })), 'Tron');
	});
});

describe('crypto wallet card background', () => {
	it('builds the gradient from the network palette', () => {
		assert.equal(
			cryptoWalletBackground(wallet()),
			'linear-gradient(135deg, #DCEEEB, #DCEEEB 55%, #DCEEEB)'
		);
		assert.equal(
			cryptoWalletBackground(
				wallet({ network: 'ethereum', colorFrom: '#111111', colorTo: '#333333' })
			),
			'linear-gradient(135deg, #111111, #E8E1F2 55%, #333333)'
		);
		assert.equal(
			cryptoWalletBackground(
				wallet({ colorFrom: '#111111', colorMid: '#222222', colorTo: '#333333' })
			),
			'linear-gradient(135deg, #111111, #222222 55%, #333333)'
		);
	});
});
