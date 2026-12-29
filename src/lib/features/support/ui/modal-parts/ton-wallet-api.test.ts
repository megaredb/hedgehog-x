import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '$lib/shared/constants';
import {
	fetchTonWalletVerified,
	requestTonProofNonce,
	resolveTonManifestUrl
} from './ton-wallet-api';

interface Call {
	url: string;
	init: RequestInit | undefined;
}

function fakeFetch(handler: (url: string) => Promise<Response> | Response) {
	const calls: Call[] = [];
	const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
		const url =
			typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
		calls.push({ url, init });
		return handler(url);
	}) as unknown as typeof fetch;
	return { fn, calls };
}

function jsonResponse(body: unknown, ok = true): Response {
	return { ok, status: ok ? 200 : 400, json: async () => body } as unknown as Response;
}

const brokenJson = {
	ok: true,
	status: 200,
	json: async (): Promise<unknown> => {
		throw new Error('bad json');
	}
} as unknown as Response;

describe('resolveTonManifestUrl', () => {
	it('returns the first candidate with a valid manifest', async () => {
		const { fn, calls } = fakeFetch((url) =>
			url === 'a' ? jsonResponse(null, false) : jsonResponse({ url: 'u', iconUrl: 'i' })
		);
		assert.equal(await resolveTonManifestUrl(['a', 'b'], fn), 'b');
		assert.deepEqual(
			calls.map((call) => call.url),
			['a', 'b']
		);
		assert.deepEqual(calls[0].init, { cache: 'no-store' });
	});

	it('skips invalid manifests and failing requests', async () => {
		const { fn, calls } = fakeFetch((url) => {
			if (url === 'a') return jsonResponse({ url: 'u' });
			if (url === 'b') throw new Error('network');
			return jsonResponse({ url: 'u', iconUrl: 'i' });
		});
		assert.equal(await resolveTonManifestUrl(['a', 'b', 'c'], fn), 'c');
		assert.deepEqual(
			calls.map((call) => call.url),
			['a', 'b', 'c']
		);
	});

	it('stops at the first valid candidate', async () => {
		const { fn, calls } = fakeFetch(() => jsonResponse({ url: 'u', iconUrl: 'i' }));
		assert.equal(await resolveTonManifestUrl(['a', 'b'], fn), 'a');
		assert.equal(calls.length, 1);
	});

	it('falls back to the first candidate when nothing validates', async () => {
		const { fn } = fakeFetch(() => jsonResponse({}));
		assert.equal(await resolveTonManifestUrl(['a', 'b'], fn), 'a');
		assert.equal(await resolveTonManifestUrl([], fn), '');
	});

	it('skips candidates with a non-JSON body', async () => {
		const { fn } = fakeFetch((url) =>
			url === 'a' ? brokenJson : jsonResponse({ url: 'u', iconUrl: 'i' })
		);
		assert.equal(await resolveTonManifestUrl(['a', 'b'], fn), 'b');
	});
});

describe('requestTonProofNonce', () => {
	it('requests the proof nonce with the JSON accept header', async () => {
		const { fn, calls } = fakeFetch(() => jsonResponse({ nonce: 'abc' }));
		assert.equal(await requestTonProofNonce(fn), 'abc');
		assert.equal(calls[0].url, '/api/user/wallets/proof');
		assert.deepEqual(calls[0].init, { headers: { Accept: 'application/json' } });
	});

	it('throws the localised sign-in error when no nonce is returned', async () => {
		const expected = strings.support.tonProofSignInError;
		const isSignInError = (error: unknown) => error instanceof Error && error.message === expected;
		const notOk = fakeFetch(() => jsonResponse({ nonce: 'abc' }, false));
		await assert.rejects(requestTonProofNonce(notOk.fn), isSignInError);
		const missing = fakeFetch(() => jsonResponse({}));
		await assert.rejects(requestTonProofNonce(missing.fn), isSignInError);
		const wrongType = fakeFetch(() => jsonResponse({ nonce: 42 }));
		await assert.rejects(requestTonProofNonce(wrongType.fn), isSignInError);
		const brokenFn = (async () => brokenJson) as unknown as typeof fetch;
		await assert.rejects(requestTonProofNonce(brokenFn), isSignInError);
	});
});

describe('fetchTonWalletVerified', () => {
	it('matches by address and verified flag', async () => {
		const { fn, calls } = fakeFetch(() =>
			jsonResponse({
				wallets: [
					{ address: 'UQ1', verified: true },
					{ address: 'UQ2', verified: false }
				]
			})
		);
		assert.equal(await fetchTonWalletVerified('UQ1', fn), true);
		assert.equal(await fetchTonWalletVerified('UQ2', fn), false);
		assert.equal(await fetchTonWalletVerified('UQ3', fn), false);
		assert.equal(calls[0].url, '/api/user/wallets');
		assert.deepEqual(calls[0].init, { headers: { Accept: 'application/json' } });
	});

	it('returns null when verification state is unknown', async () => {
		const notOk = fakeFetch(() => jsonResponse({ wallets: [] }, false));
		assert.equal(await fetchTonWalletVerified('UQ1', notOk.fn), null);
		const throwing = fakeFetch(() => {
			throw new Error('offline');
		});
		assert.equal(await fetchTonWalletVerified('UQ1', throwing.fn), null);
		const malformed = fakeFetch(() => jsonResponse({}));
		assert.equal(await fetchTonWalletVerified('UQ1', malformed.fn), false);
	});
});
