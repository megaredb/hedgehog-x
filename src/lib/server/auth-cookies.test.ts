import test from 'node:test';
import assert from 'node:assert/strict';
import {
	clearSessionCookies,
	cookieDomainAppliesToHost,
	DEFAULT_COOKIE_PREFIX,
	hasSessionCookieHeader,
	normalizeCookieDomain,
	normalizeCookiePrefix,
	prefixedUiCookieName,
	sessionCookieNames
} from '$lib/server/auth-cookies';

test('normalizes cookie prefix and domain', () => {
	assert.equal(normalizeCookiePrefix(undefined), DEFAULT_COOKIE_PREFIX);
	assert.equal(normalizeCookiePrefix('  '), DEFAULT_COOKIE_PREFIX);
	assert.equal(normalizeCookiePrefix(' hedgehog-dev '), 'hedgehog-dev');
	assert.equal(normalizeCookiePrefix('bad prefix!@#'), 'badprefix');
	assert.equal(normalizeCookieDomain(''), undefined);
	assert.equal(normalizeCookieDomain(' .hedgehog-inc.one '), '.hedgehog-inc.one');
});

test('detects session cookies for both configured and default prefixes', () => {
	assert.equal(hasSessionCookieHeader(null, 'hedgehog-dev'), false);
	assert.equal(
		hasSessionCookieHeader('foo=bar; hedgehog-dev.session_token=abc', 'hedgehog-dev'),
		true
	);
	assert.equal(
		hasSessionCookieHeader('__Secure-hedgehog-dev.session_token=abc', 'hedgehog-dev'),
		true
	);
	assert.equal(hasSessionCookieHeader('better-auth.session_token=abc', 'hedgehog-dev'), true);
	assert.equal(hasSessionCookieHeader('hedgehog_theme=dark', 'hedgehog-dev'), false);
});

test('clears host-only and cross-subdomain session cookies', () => {
	const deleted: Array<{ name: string; opts: { path?: string; domain?: string } }> = [];
	clearSessionCookies(
		{
			delete(name, opts) {
				deleted.push({ name, opts });
			}
		},
		'hedgehog-dev',
		'.hedgehog-inc.one'
	);
	const names = sessionCookieNames('hedgehog-dev');
	assert.ok(names.includes('hedgehog-dev.session_token'));
	assert.ok(names.includes('__Secure-hedgehog-dev.session_token'));
	assert.ok(names.includes('better-auth.session_token'));
	assert.equal(deleted.length, names.length * 2);
	assert.ok(
		deleted.some(
			(item) => item.name === 'hedgehog-dev.session_token' && item.opts.domain === undefined
		)
	);
	assert.ok(
		deleted.some(
			(item) =>
				item.name === '__Secure-hedgehog-dev.session_token' &&
				item.opts.domain === '.hedgehog-inc.one'
		)
	);
});

test('checks cookieDomainAppliesToHost and scopes UI cookie names by env prefix', () => {
	assert.equal(cookieDomainAppliesToHost('.hedgehog-inc.one', 'ru.hedgehog-inc.one'), true);
	assert.equal(cookieDomainAppliesToHost('.hedgehog-inc.one', 'hedgehog-inc.one'), true);
	assert.equal(cookieDomainAppliesToHost('.hedgehog-inc.one', 'localhost'), false);
	assert.equal(
		cookieDomainAppliesToHost('.test.hedgehog-inc.one', 'ru-test.hedgehog-inc.one'),
		false
	);
	assert.equal(
		prefixedUiCookieName('hedgehog_theme', 'hedgehog-test'),
		'hedgehog-test_hedgehog_theme'
	);
	assert.equal(prefixedUiCookieName('hedgehog_theme', undefined), 'hedgehog_theme');
});
