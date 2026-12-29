import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	DEFAULT_UMAMI_HOST,
	normalizeUmamiHost,
	resolveUmamiHosts
} from '$lib/shared/lib/utils/umami';

describe('umami mirror resolver', () => {
	it('normalizes bare hostnames and strips trailing slashes', () => {
		assert.equal(normalizeUmamiHost('umami.hedgehog-inc.one'), 'https://umami.hedgehog-inc.one');
		assert.equal(
			normalizeUmamiHost('https://ru-umami.hedgehog-inc.one///'),
			'https://ru-umami.hedgehog-inc.one'
		);
		assert.equal(normalizeUmamiHost('http://localhost:3001/'), 'http://localhost:3001');
		assert.equal(normalizeUmamiHost('   '), null);
		assert.equal(normalizeUmamiHost(undefined), null);
	});

	it('picks primary host on non-RU domains and exposes RU mirror as fallback', () => {
		assert.deepEqual(
			resolveUmamiHosts({
				primaryHost: 'https://umami.hedgehog-inc.one',
				ruHost: 'https://ru-umami.hedgehog-inc.one',
				hostname: 'hedgehog-inc.one'
			}),
			{
				primary: 'https://umami.hedgehog-inc.one',
				fallback: 'https://ru-umami.hedgehog-inc.one'
			}
		);
	});

	it('picks RU mirror on both hyphenated and dotted RU domains with main host fallback', () => {
		for (const hostname of [
			'ru.hedgehog-inc.one',
			'ru-dev.hedgehog-inc.one',
			'ru.dev.hedgehog-inc.one',
			'ru-test.hedgehog-inc.localhost'
		]) {
			assert.deepEqual(
				resolveUmamiHosts({
					primaryHost: 'https://umami.hedgehog-inc.one',
					ruHost: 'https://ru.umami.hedgehog-inc.one',
					hostname
				}),
				{
					primary: 'https://ru.umami.hedgehog-inc.one',
					fallback: 'https://umami.hedgehog-inc.one'
				}
			);
		}
	});

	it('omits fallback when RU mirror is not configured or equals primary', () => {
		assert.deepEqual(
			resolveUmamiHosts({
				primaryHost: 'https://umami.hedgehog-inc.one',
				ruHost: '',
				hostname: 'ru.hedgehog-inc.one'
			}),
			{
				primary: 'https://umami.hedgehog-inc.one',
				fallback: null
			}
		);

		assert.deepEqual(
			resolveUmamiHosts({
				primaryHost: 'https://umami.hedgehog-inc.one/',
				ruHost: 'umami.hedgehog-inc.one',
				hostname: 'ru.hedgehog-inc.one'
			}),
			{
				primary: 'https://umami.hedgehog-inc.one',
				fallback: null
			}
		);
	});

	it('falls back to default Umami Cloud host when primaryHost is omitted', () => {
		assert.deepEqual(resolveUmamiHosts({ hostname: 'hedgehog-inc.one' }), {
			primary: DEFAULT_UMAMI_HOST,
			fallback: null
		});
	});
});
