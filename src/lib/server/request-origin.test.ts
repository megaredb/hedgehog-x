import test from 'node:test';
import assert from 'node:assert/strict';
import { isTrustedRequest } from './request-origin';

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

test('request without origin and without fetch metadata is rejected', () => {
	assert.equal(isTrustedRequest(post({}), url), false);
});
