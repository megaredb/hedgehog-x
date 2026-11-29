import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAdSettings, selectCustomBanner, shouldShowAdPlacement } from './selector';

describe('ads/selector', () => {
	it('normalizes ad settings safely and rejects javascript URLs', () => {
		const normalized = normalizeAdSettings({
			adsEnabled: true,
			hideForSubscribers: true,
			placements: {
				catalog_top: {
					enabled: true,
					provider: 'yandex_rtb',
					yandexBlockId: 'R-A-123456-1',
					heightPx: 999
				},
				book_below_volumes: {
					enabled: true,
					provider: 'external_iframe',
					iframeUrl: 'http://insecure.example.com/ad'
				}
			},
			banners: [
				{
					id: 'b1',
					enabled: true,
					placement: 'volume_below_chapters',
					title: 'Поддержите HEDGEHOG.INC',
					targetUrl: 'javascript:alert(1)',
					imageUrl: '/logo.webp',
					weight: 20
				}
			]
		});

		assert.equal(normalized.adsEnabled, true);
		assert.equal(normalized.placements.catalog_top.provider, 'yandex_rtb');
		assert.equal(normalized.placements.catalog_top.heightPx, 420);
		assert.equal(normalized.placements.book_below_volumes.iframeUrl, '');
		assert.equal(normalized.banners.length, 1);
		assert.equal(normalized.banners[0].targetUrl, '');
		assert.equal(normalized.banners[0].imageUrl, '/logo.webp');
	});

	it('hides ads when disabled or for subscribers/admins', () => {
		const settings = normalizeAdSettings({
			adsEnabled: true,
			hideForSubscribers: true,
			placements: {
				catalog_top: { enabled: true, provider: 'custom' }
			},
			banners: [
				{
					id: 'promo',
					enabled: true,
					placement: 'all',
					title: 'Промо',
					targetUrl: '/subscription',
					weight: 10
				}
			]
		});

		assert.equal(
			shouldShowAdPlacement(settings, 'catalog_top', { subscriptionActive: false, isAdmin: false }),
			true
		);
		assert.equal(
			shouldShowAdPlacement(settings, 'catalog_top', { subscriptionActive: true, isAdmin: false }),
			false
		);
		assert.equal(
			shouldShowAdPlacement(settings, 'catalog_top', { subscriptionActive: false, isAdmin: true }),
			false
		);
		assert.equal(
			shouldShowAdPlacement({ ...settings, adsEnabled: false }, 'catalog_top', {
				subscriptionActive: false,
				isAdmin: false
			}),
			false
		);
	});

	it('selects custom banners according to placement and weight', () => {
		const settings = normalizeAdSettings({
			adsEnabled: true,
			banners: [
				{ id: 'a', enabled: true, placement: 'catalog_top', title: 'A', weight: 1 },
				{ id: 'b', enabled: true, placement: 'catalog_top', title: 'B', weight: 3 },
				{ id: 'c', enabled: false, placement: 'catalog_top', title: 'C', weight: 10 }
			]
		});
		assert.equal(selectCustomBanner(settings.banners, 'catalog_top', 0)?.id, 'a');
		assert.equal(selectCustomBanner(settings.banners, 'catalog_top', 1)?.id, 'b');
		assert.equal(selectCustomBanner(settings.banners, 'catalog_top', 3)?.id, 'b');
		assert.equal(selectCustomBanner(settings.banners, 'volume_below_chapters', 0), null);
	});
});
