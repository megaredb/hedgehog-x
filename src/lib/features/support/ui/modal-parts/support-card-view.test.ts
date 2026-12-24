import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	compactCardValue,
	groupCardValue,
	isTonCardTarget,
	supportCardBackground,
	supportCardWalletAction
} from './support-card-view';

describe('compactCardValue', () => {
	it('removes any whitespace from the copied value', () => {
		assert.equal(compactCardValue(' 1234 5678\n90 '), '1234567890');
		assert.equal(compactCardValue(''), '');
	});
});

describe('groupCardValue', () => {
	it('splits a compact value into groups of four', () => {
		assert.deepEqual(groupCardValue(''), []);
		assert.deepEqual(groupCardValue('12345'), ['1234', '5']);
		assert.deepEqual(groupCardValue('123456789'), ['1234', '5678', '9']);
	});
});

describe('isTonCardTarget', () => {
	it('matches the Gram center logo or the TON network only', () => {
		assert.equal(isTonCardTarget('gram', undefined), true);
		assert.equal(isTonCardTarget('network', 'ton'), true);
		assert.equal(isTonCardTarget('network', 'ethereum'), false);
		assert.equal(isTonCardTarget(undefined, undefined), false);
	});
});

describe('supportCardWalletAction', () => {
	const base = { tonTarget: true, connected: true, compactValue: 'UQ123' };

	it('offers the Walt deeplink without an address for the Walt wallet', () => {
		assert.deepEqual(supportCardWalletAction({ ...base, brand: 'walt' }), {
			label: 'Walt',
			href: 'https://t.me/walt/start?startapp=send'
		});
	});

	it('encodes the address into the Telegram send link', () => {
		assert.deepEqual(
			supportCardWalletAction({ ...base, compactValue: 'UQ1+2', brand: 'telegram' }),
			{
				label: 'Telegram',
				href: 'tg://sendgrams?to=UQ1%2B2'
			}
		);
	});

	it('returns null until a TON target is connected with a known brand and address', () => {
		assert.equal(supportCardWalletAction({ ...base, brand: null }), null);
		assert.equal(supportCardWalletAction({ ...base, connected: false, brand: 'telegram' }), null);
		assert.equal(supportCardWalletAction({ ...base, tonTarget: false, brand: 'telegram' }), null);
		assert.equal(supportCardWalletAction({ ...base, compactValue: '', brand: 'telegram' }), null);
	});
});

describe('supportCardBackground', () => {
	const theme = {
		colorFrom: '#111111',
		colorTo: '#222222',
		colorMid: '#333333',
		colorEnd: '#444444',
		accent: '#555555'
	};

	it('builds the flat three-stop gradient', () => {
		assert.equal(
			supportCardBackground({ ...theme, flat: true }),
			'linear-gradient(135deg, #111111, #333333 55%, #222222)'
		);
		assert.equal(
			supportCardBackground({ colorFrom: 'a', colorTo: 'b', accent: 'c', flat: true }),
			'linear-gradient(135deg, a, b 55%, b)'
		);
	});

	it('builds the radial glow over the angled gradient', () => {
		assert.equal(
			supportCardBackground(theme),
			'radial-gradient(ellipse at 50% 30%, #555555 0%, transparent 58%), linear-gradient(145deg, #111111, #333333 55%, #444444)'
		);
		assert.equal(
			supportCardBackground({ colorFrom: 'a', colorTo: 'b', accent: 'c' }),
			'radial-gradient(ellipse at 50% 30%, c 0%, transparent 58%), linear-gradient(145deg, a, b 55%, a)'
		);
	});
});
