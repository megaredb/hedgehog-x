import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	CSP_CONNECT_SOURCES,
	CSP_SCRIPT_SOURCES,
	appendCspSources,
	configuredUmamiOrigins,
	mediaConnectOrigins
} from '$lib/server/csp-policy';

describe('CSP allowlists', () => {
	it('never allows a bare https: or * wildcard in script-src/connect-src', () => {
		for (const source of [...CSP_SCRIPT_SOURCES, ...CSP_CONNECT_SOURCES]) {
			assert.notEqual(source, 'https:');
			assert.notEqual(source, '*');
		}
	});

	it('explicitly allowlists Umami, Telegram, Yandex ads and TonConnect', () => {
		for (const required of [
			'https://cloud.umami.is',
			'https://telegram.org',
			'https://yandex.ru',
			'https://yastatic.net'
		]) {
			assert.ok(CSP_SCRIPT_SOURCES.includes(required as never), required);
		}
		for (const required of [
			'https://cloud.umami.is',
			'https://telegram.org',
			'https://yandex.ru',
			'https://config.ton.org',
			'https://bridge.tonapi.io'
		]) {
			assert.ok(CSP_CONNECT_SOURCES.includes(required as never), required);
		}
	});

	it('normalizes runtime Umami hosts into origins and drops invalid values', () => {
		assert.deepEqual(
			configuredUmamiOrigins({
				PUBLIC_UMAMI_HOST: 'https://umami.hedgehog-inc.one/script.js',
				PUBLIC_UMAMI_HOST_RU: 'https://ru-umami.hedgehog-inc.one/'
			}),
			['https://umami.hedgehog-inc.one', 'https://ru-umami.hedgehog-inc.one']
		);
		assert.deepEqual(configuredUmamiOrigins({ PUBLIC_UMAMI_HOST: 'javascript:alert(1)' }), []);
		assert.deepEqual(configuredUmamiOrigins({}), []);
	});

	it('adds R2, env and DB mirror origins to connect-src only', () => {
		const origins = mediaConnectOrigins(
			{
				R2_ACCOUNT_ID: 'abc123',
				R2_PUBLIC_URL: 'https://files.example.test',
				MEDIA_DIRECT_BASE_URL: 'https://direct.example.test/base',
				PRIMARY_FILES_HOST: 'files.hedgehog-inc.one',
				RU_FILES_HOST: 'ru-files.hedgehog-inc.one'
			},
			['cdn.example.test']
		);
		assert.deepEqual(origins, [
			'https://abc123.r2.cloudflarestorage.com',
			'https://files.example.test',
			'https://direct.example.test',
			'https://files.hedgehog-inc.one',
			'https://ru-files.hedgehog-inc.one',
			'https://cdn.example.test'
		]);
		assert.deepEqual(mediaConnectOrigins({ R2_ACCOUNT_ID: 'bad id/../x' }), []);
	});

	it('appends sources to existing directives without touching the nonce', () => {
		const header =
			"default-src 'self'; script-src 'self' 'nonce-abc123' https://cloud.umami.is; connect-src 'self'; frame-ancestors 'none'";
		const result = appendCspSources(header, {
			'script-src': ['https://umami.example.test', 'https://cloud.umami.is'],
			'connect-src': ['https://umami.example.test', 'https://media.example.test']
		});
		assert.equal(
			result,
			"default-src 'self'; script-src 'self' 'nonce-abc123' https://cloud.umami.is https://umami.example.test; connect-src 'self' https://umami.example.test https://media.example.test; frame-ancestors 'none'"
		);
		assert.ok(result.includes("'nonce-abc123'"));
	});

	it('leaves a header without matching directives unchanged', () => {
		const header = "default-src 'self'; frame-ancestors 'none'";
		assert.equal(appendCspSources(header, { 'script-src': ['https://x.test'] }), header);
	});
});
