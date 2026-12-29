import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getProviderActionState, getProviderLinkInfo } from './profile-providers';

const labels = {
	unavailableOffline: 'Недоступно в офлайн-режиме',
	cannotUnlinkLast: 'Нельзя отвязать последний способ входа',
	unlinkBtn: 'Отвязать',
	linkBtn: 'Привязать'
};

describe('getProviderLinkInfo', () => {
	it('reports an unlinked provider when no account matches', () => {
		assert.deepEqual(getProviderLinkInfo([], 'telegram-oidc'), {
			linked: false,
			accountId: null,
			isLast: false
		});
	});

	it('returns the account id and marks a single linked account as the last one', () => {
		assert.deepEqual(
			getProviderLinkInfo([{ providerId: 'telegram-oidc', accountId: 'acc-1' }], 'telegram-oidc'),
			{ linked: true, accountId: 'acc-1', isLast: true }
		);
	});

	it('uses the first matching account and allows unlinking when another account exists', () => {
		assert.deepEqual(
			getProviderLinkInfo(
				[
					{ providerId: 'telegram-oidc', accountId: 'first' },
					{ providerId: 'telegram-oidc', accountId: 'second' },
					{ providerId: 'discord', accountId: 'discord-1' }
				],
				'telegram-oidc'
			),
			{ linked: true, accountId: 'first', isLast: false }
		);
	});

	it('does not share mutable link info between calls', () => {
		const first = getProviderLinkInfo([], 'telegram-oidc');
		first.isLast = true;
		assert.equal(getProviderLinkInfo([], 'discord').isLast, false);
	});
});

describe('getProviderActionState', () => {
	const linkedLast = { linked: true, accountId: 'acc', isLast: true };
	const linkedMore = { linked: true, accountId: 'acc', isLast: false };
	const unlinked = { linked: false, accountId: null, isLast: false };

	it('offers linking for an unlinked provider', () => {
		assert.deepEqual(
			getProviderActionState({ online: true, pending: false, link: unlinked, labels }),
			{ action: 'link', disabled: false, title: labels.linkBtn }
		);
	});

	it('disables linking while offline and explains why', () => {
		assert.deepEqual(
			getProviderActionState({ online: false, pending: false, link: unlinked, labels }),
			{ action: 'link', disabled: true, title: labels.unavailableOffline }
		);
	});

	it('disables actions while an accounts request is pending', () => {
		assert.equal(
			getProviderActionState({ online: true, pending: true, link: unlinked, labels }).disabled,
			true
		);
		assert.equal(
			getProviderActionState({ online: true, pending: true, link: linkedMore, labels }).disabled,
			true
		);
	});

	it('offers unlinking when another sign-in method exists', () => {
		assert.deepEqual(
			getProviderActionState({ online: true, pending: false, link: linkedMore, labels }),
			{ action: 'unlink', disabled: false, title: labels.unlinkBtn }
		);
	});

	it('disables unlinking of the last sign-in method and explains why', () => {
		assert.deepEqual(
			getProviderActionState({ online: true, pending: false, link: linkedLast, labels }),
			{ action: 'unlink', disabled: true, title: labels.cannotUnlinkLast }
		);
	});

	it('prefers the offline explanation for the last sign-in method', () => {
		assert.equal(
			getProviderActionState({ online: false, pending: false, link: linkedLast, labels }).title,
			labels.unavailableOffline
		);
	});
});
