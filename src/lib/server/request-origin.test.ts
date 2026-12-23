import test from 'node:test';
import assert from 'node:assert/strict';
import { isTrustedRequest } from '$lib/server/request-origin';

const url = new URL('https://example.com/api/user/sync');

function post(headers: Record<string, string>): Request {
	return new Request(url, { method: 'POST', headers });
}

test('same-origin request is trusted', () => {
	assert.equal(isTrustedRequest(post({ origin: 'https://example.com' }), url), true);
});

test('foreign origin is rejected', () => {
	assert.equal(isTrustedRequest(post({ origin: 'https://evil.example' }), url), false);
});

test('missing origin falls back to Sec-Fetch-Site', () => {
	assert.equal(isTrustedRequest(post({ 'sec-fetch-site': 'same-origin' }), url), true);
	assert.equal(isTrustedRequest(post({ 'sec-fetch-site': 'cross-site' }), url), false);
});

test('same-site sibling subdomain is rejected without Origin (parent-domain cookie)', () => {
	assert.equal(isTrustedRequest(post({ 'sec-fetch-site': 'same-site' }), url), false);
});

test('user-initiated request without Origin is accepted', () => {
	assert.equal(isTrustedRequest(post({ 'sec-fetch-site': 'none' }), url), true);
});

test('request without origin and without fetch metadata is rejected', () => {
	assert.equal(isTrustedRequest(post({}), url), false);
});

test('X-Forwarded-Host is ignored unless the proxy header is explicitly trusted', () => {
	const previous = process.env.HOST_HEADER;
	delete process.env.HOST_HEADER;
	try {
		assert.equal(
			isTrustedRequest(
				post({ origin: 'https://evil.example', 'x-forwarded-host': 'evil.example' }),
				url
			),
			false
		);
		process.env.HOST_HEADER = 'x-forwarded-host';
		assert.equal(
			isTrustedRequest(
				post({ origin: 'https://ru.example.com', 'x-forwarded-host': 'ru.example.com' }),
				url
			),
			true
		);
	} finally {
		if (previous === undefined) delete process.env.HOST_HEADER;
		else process.env.HOST_HEADER = previous;
	}
});

test('multi-host deployment can match the Host header', () => {
	assert.equal(
		isTrustedRequest(post({ origin: 'https://ru.example.com', host: 'ru.example.com' }), url),
		true
	);
});
