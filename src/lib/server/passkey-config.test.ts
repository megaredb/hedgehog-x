import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildPasskeyConfig } from './passkey-config';

describe('passkey config', () => {
	it('shares one RP ID across main and RU subdomains via the cookie parent domain', () => {
		const config = buildPasskeyConfig({
			allowedHosts: ['hedgehog-inc.one', 'ru.hedgehog-inc.one'],
			fallbackUrl: 'https://hedgehog-inc.one',
			cookieDomain: '.hedgehog-inc.one'
		});
		assert.equal(config.rpID, 'hedgehog-inc.one');
		assert.ok(config.origins.includes('https://hedgehog-inc.one'));
		assert.ok(config.origins.includes('https://ru.hedgehog-inc.one'));
	});

	it('falls back to the first allowed host and supports local https + http origins', () => {
		const config = buildPasskeyConfig({
			allowedHosts: ['hedgehog-inc.localhost', 'ru.hedgehog-inc.localhost', 'localhost:5173'],
			fallbackUrl: 'http://localhost:5173'
		});
		assert.equal(config.rpID, 'hedgehog-inc.localhost');
		assert.ok(config.origins.includes('https://hedgehog-inc.localhost'));
		assert.ok(config.origins.includes('https://ru.hedgehog-inc.localhost'));
		assert.ok(config.origins.includes('http://localhost:5173'));
		assert.ok(config.origins.includes('https://localhost:5173'));
	});

	it('prefers explicit overrides and skips wildcard hosts', () => {
		const config = buildPasskeyConfig({
			allowedHosts: ['*.a.2na.am', 'dev.hedgehog-inc.one'],
			cookieDomain: '.hedgehog-inc.one',
			explicitRpId: 'Example.com',
			extraOrigins: 'https://extra.example/a, not a url'
		});
		assert.equal(config.rpID, 'example.com');
		assert.equal(config.origins.includes('https://*.a.2na.am'), false);
		assert.ok(config.origins.includes('https://extra.example'));
	});
	it('uses the parent cookie domain for sibling dev/ru-dev hosts', () => {
		const config = buildPasskeyConfig({
			allowedHosts: ['dev.hedgehog-inc.one', 'ru-dev.hedgehog-inc.one'],
			fallbackUrl: 'https://dev.hedgehog-inc.one',
			cookieDomain: '.hedgehog-inc.one'
		});
		assert.equal(config.rpID, 'hedgehog-inc.one');
		assert.ok(config.origins.includes('https://dev.hedgehog-inc.one'));
		assert.ok(config.origins.includes('https://ru-dev.hedgehog-inc.one'));
	});
});
