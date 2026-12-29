import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isWebKitBrowser, supportsPushInContext } from '$lib/features/client/push-notifications';

const safariUa =
	'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15';
const iosSafariUa =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const chromeUa =
	'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const supported = {
	hasWindow: true,
	hasNotification: true,
	hasServiceWorker: true,
	hasPushManager: true,
	standalone: false
} as const;

describe('push-notifications WebKit gating (RESP-04)', () => {
	it('recognises Safari/WebKit without matching Chromium engines', () => {
		assert.equal(isWebKitBrowser(safariUa), true);
		assert.equal(isWebKitBrowser(iosSafariUa), true);
		assert.equal(isWebKitBrowser(chromeUa), false);
		assert.equal(
			isWebKitBrowser('Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0'),
			false
		);
	});

	it('disables Web Push in non-standalone Safari to avoid the getSubscription renderer hang', () => {
		assert.equal(supportsPushInContext({ ...supported, userAgent: safariUa }), false);
		assert.equal(supportsPushInContext({ ...supported, userAgent: iosSafariUa }), false);
	});

	it('keeps Web Push for installed Safari web apps and other engines', () => {
		assert.equal(
			supportsPushInContext({ ...supported, userAgent: safariUa, standalone: true }),
			true
		);
		assert.equal(supportsPushInContext({ ...supported, userAgent: chromeUa }), true);
	});

	it('requires the browser push APIs', () => {
		assert.equal(
			supportsPushInContext({ ...supported, userAgent: chromeUa, hasPushManager: false }),
			false
		);
		assert.equal(
			supportsPushInContext({ ...supported, userAgent: chromeUa, hasWindow: false }),
			false
		);
	});
});
