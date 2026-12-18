import test from 'node:test';
import assert from 'node:assert/strict';
import {
	buildErrorFingerprint,
	normalizeErrorLogInput,
	scrubErrorUrl,
	scrubSensitiveText
} from './error-log-utils';

test('scrubs secrets, bearer tokens, cookies, and db URLs from error logs', () => {
	const raw =
		'Auth failed Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.secret postgres://root:pass123@db:5432/local better-auth.session_token=abc123def';
	const cleaned = scrubSensitiveText(raw);
	assert.ok(!cleaned.includes('eyJhbGciOiJIUzI1NiJ9'));
	assert.ok(!cleaned.includes('pass123'));
	assert.ok(!cleaned.includes('abc123def'));
	assert.ok(cleaned.includes('[REDACTED]'));
});

test('scrubs sensitive query parameters from URLs', () => {
	const cleaned = scrubErrorUrl('https://test.hedgehog-inc.one/auth?code=mysecret&tab=1&token=xyz');
	assert.ok(cleaned);
	assert.ok(!cleaned.includes('mysecret'));
	assert.ok(!cleaned.includes('xyz'));
	assert.ok(cleaned.includes('tab=1'));
});

test('deduplicates similar errors into identical fingerprints across variable IDs', () => {
	const fp1 = buildErrorFingerprint({
		source: 'client',
		route: '/books/1',
		status: 500,
		message: 'Failed request 1700000123456'
	});
	const fp2 = buildErrorFingerprint({
		source: 'client',
		route: '/books/1',
		status: 500,
		message: 'Failed request 1700000999999'
	});
	assert.equal(fp1, fp2);
	assert.equal(fp1.length, 64);

	assert.equal(normalizeErrorLogInput({ source: 'client', message: '   ' }), null);
});
