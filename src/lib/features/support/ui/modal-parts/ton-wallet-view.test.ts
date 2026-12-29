import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '$lib/shared/constants';
import {
	extractTonProof,
	isTonConnectBusy,
	isTonManifestPayload,
	shortTonAddress,
	tonChainLabel,
	tonManifestCandidates,
	tonWalletBrandLabel,
	tonWalletErrorText
} from './ton-wallet-view';

const ORIGIN = 'https://app.test';
const BASE_CONTEXT = {
	manifestUrl: '',
	origin: ORIGIN,
	protocol: 'https:',
	hostname: 'app.test'
};

describe('tonManifestCandidates', () => {
	it('uses the origin manifest when nothing is configured', () => {
		assert.deepEqual(tonManifestCandidates(BASE_CONTEXT), [
			'https://app.test/tonconnect-manifest.json'
		]);
	});

	it('prefers the configured https manifest on a non-local http page', () => {
		const candidates = tonManifestCandidates({
			...BASE_CONTEXT,
			protocol: 'http:',
			manifestUrl: ' https://cdn.test/manifest.json '
		});
		assert.deepEqual(candidates, [
			'https://cdn.test/manifest.json',
			'https://app.test/tonconnect-manifest.json'
		]);
	});

	it('tries the origin first on https and on local hosts', () => {
		const https = tonManifestCandidates({
			...BASE_CONTEXT,
			manifestUrl: 'https://cdn.test/manifest.json'
		});
		assert.deepEqual(https, [
			'https://app.test/tonconnect-manifest.json',
			'https://cdn.test/manifest.json'
		]);
		for (const hostname of ['localhost', '127.0.0.1', '[::1]']) {
			const local = tonManifestCandidates({
				...BASE_CONTEXT,
				protocol: 'http:',
				hostname,
				manifestUrl: 'https://cdn.test/manifest.json'
			});
			assert.equal(local[0], 'https://app.test/tonconnect-manifest.json');
			assert.deepEqual(local.slice(1), ['https://cdn.test/manifest.json']);
		}
	});

	it('deduplicates a configured manifest equal to the origin one', () => {
		assert.deepEqual(
			tonManifestCandidates({
				...BASE_CONTEXT,
				manifestUrl: 'https://app.test/tonconnect-manifest.json'
			}),
			['https://app.test/tonconnect-manifest.json']
		);
	});
});

describe('isTonManifestPayload', () => {
	it('requires string url and iconUrl fields', () => {
		assert.equal(isTonManifestPayload({ url: 'u', iconUrl: 'i' }), true);
		assert.equal(isTonManifestPayload({ url: 'u' }), false);
		assert.equal(isTonManifestPayload({ url: 1, iconUrl: 'i' }), false);
		assert.equal(isTonManifestPayload(null), false);
		assert.equal(isTonManifestPayload('u'), false);
	});
});

describe('tonWalletErrorText', () => {
	it('returns the offline message when the browser is offline', () => {
		assert.equal(
			tonWalletErrorText(new Error('manifest'), false),
			strings.support.tonOfflineMessage
		);
	});

	it('maps manifest and network failures to the localised messages', () => {
		assert.equal(
			tonWalletErrorText(new Error('Could not load MANIFEST'), true),
			strings.support.tonManifestError
		);
		assert.equal(tonWalletErrorText('Failed to fetch', true), strings.support.tonOfflineMessage);
		assert.equal(
			tonWalletErrorText(new Error('Failed to fetch dynamically imported module'), true),
			strings.support.tonOfflineMessage
		);
	});

	it('keeps a useful message and falls back to the generic one', () => {
		assert.equal(tonWalletErrorText('Wallet rejected', true), 'Wallet rejected');
		assert.equal(tonWalletErrorText('', true), strings.support.tonConnectFailed);
		assert.equal(tonWalletErrorText({}, true), strings.support.tonConnectFailed);
	});
});

describe('wallet view helpers', () => {
	it('labels the known wallet brands and falls back to the app name', () => {
		assert.equal(tonWalletBrandLabel('walt', 'telegram-wallet'), 'Walt');
		assert.equal(tonWalletBrandLabel('telegram', 'telegram'), 'Telegram');
		assert.equal(tonWalletBrandLabel(null, 'MyWallet'), 'MyWallet');
		assert.equal(tonWalletBrandLabel(null, ''), strings.support.tonWalletFallback);
		assert.equal(tonWalletBrandLabel(null, null), strings.support.tonWalletFallback);
	});

	it('shortens long addresses only', () => {
		const long = 'UQ' + 'a'.repeat(46);
		assert.equal(shortTonAddress(long), `${long.slice(0, 4)}…${long.slice(-4)}`);
		assert.equal(shortTonAddress('123456789012'), '123456789012');
		assert.equal(shortTonAddress('1234567890123'), '1234…0123');
	});

	it('maps known TON chains', () => {
		assert.equal(tonChainLabel('-239'), 'TON Mainnet');
		assert.equal(tonChainLabel('-3'), 'TON Testnet');
		assert.equal(tonChainLabel('1'), '1');
	});

	it('treats loading and opening as busy states', () => {
		assert.equal(isTonConnectBusy('loading'), true);
		assert.equal(isTonConnectBusy('opening'), true);
		assert.equal(isTonConnectBusy('ready'), false);
		assert.equal(isTonConnectBusy('error'), false);
	});
});

describe('extractTonProof', () => {
	const proof = {
		timestamp: 1,
		domain: { lengthBytes: 1, value: 'app.test' },
		payload: 'nonce',
		signature: 'sig'
	};

	it('returns the nested tonProof payload object', () => {
		assert.equal(extractTonProof({ connectItems: { tonProof: { proof } } }), proof);
	});

	it('returns null for missing or malformed proof data', () => {
		assert.equal(extractTonProof(null), null);
		assert.equal(extractTonProof({}), null);
		assert.equal(extractTonProof({ connectItems: null }), null);
		assert.equal(extractTonProof({ connectItems: {} }), null);
		assert.equal(extractTonProof({ connectItems: { tonProof: null } }), null);
		assert.equal(extractTonProof({ connectItems: { tonProof: { proof: null } } }), null);
		assert.equal(extractTonProof({ connectItems: { tonProof: { proof: ['sig'] } } }), null);
	});
});
