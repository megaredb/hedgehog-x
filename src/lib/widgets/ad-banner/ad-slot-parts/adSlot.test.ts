import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	DEFAULT_AD_SCHEDULE,
	type AdPlacementConfig,
	type AdSettings,
	type CustomAdBanner
} from '$lib/entities/ad';
import {
	adBannerAccentBackground,
	adRotationSeed,
	isExternalAdTarget,
	resolveAdSlotState,
	yandexRtbContainerId,
	yandexRtbInnerHeightPx
} from '$lib/widgets/ad-banner/ad-slot-parts/adSlot';

const NOW = new Date('2026-01-15T12:00:05.000Z');

function placement(overrides: Partial<AdPlacementConfig> = {}): AdPlacementConfig {
	return {
		enabled: true,
		provider: 'custom',
		yandexBlockId: '',
		iframeUrl: '',
		heightPx: 112,
		schedule: { ...DEFAULT_AD_SCHEDULE },
		...overrides
	};
}

const BANNER: CustomAdBanner = {
	id: 'demo-banner',
	enabled: true,
	placement: 'catalog_top',
	title: 'Демо-баннер',
	description: 'Описание',
	ctaLabel: '',
	targetUrl: 'https://example.test/promo',
	imageUrl: '/logo.webp',
	videoUrl: '',
	mediaType: 'image',
	accentColor: '#7c3aed',
	weight: 10
};

function adSettings(overrides: Partial<AdSettings> = {}): AdSettings {
	return {
		adsEnabled: true,
		hideForSubscribers: true,
		placements: {
			catalog_top: placement(),
			book_below_volumes: placement(),
			volume_below_chapters: placement()
		},
		banners: [BANNER],
		...overrides
	};
}

const GUEST = { subscriptionActive: false, isAdmin: false };
const SUBSCRIBER = { subscriptionActive: true, isAdmin: false };

describe('ads/adSlot helpers', () => {
	it('keeps the rotation seed stable within a minute and salts it per placement', () => {
		const sameMinute = new Date('2026-01-15T12:00:59.999Z');
		const nextMinute = new Date('2026-01-15T12:01:00.000Z');
		assert.equal(adRotationSeed(NOW, 'catalog_top'), adRotationSeed(sameMinute, 'catalog_top'));
		assert.equal(adRotationSeed(nextMinute, 'catalog_top'), adRotationSeed(NOW, 'catalog_top') + 1);
		assert.notEqual(adRotationSeed(NOW, 'catalog_top'), adRotationSeed(NOW, 'book_below_volumes'));
	});

	it('builds the RTB container id only when a block id exists', () => {
		assert.equal(
			yandexRtbContainerId('R-A-123456-1', 'catalog_top'),
			'yandex_rtb_R-A-123456-1_catalog_top'
		);
		assert.equal(yandexRtbContainerId('', 'catalog_top'), '');
	});

	it('keeps the RTB inner height at least 50px', () => {
		assert.equal(yandexRtbInnerHeightPx(112), 84);
		assert.equal(yandexRtbInnerHeightPx(60), 50);
	});

	it('treats only http(s) targets as external', () => {
		assert.equal(isExternalAdTarget('https://example.test'), true);
		assert.equal(isExternalAdTarget('http://example.test'), true);
		assert.equal(isExternalAdTarget('/subscription'), false);
		assert.equal(isExternalAdTarget('//example.test'), false);
	});

	it('applies the accent gradient only for a hex color', () => {
		assert.equal(
			adBannerAccentBackground('#7c3aed'),
			'background: linear-gradient(135deg, #7c3aed1a, transparent 65%);'
		);
		assert.equal(adBannerAccentBackground(''), undefined);
		assert.equal(
			adBannerAccentBackground('red; background-image: url(https://evil.test)'),
			undefined
		);
	});

	it('resolves a visible custom slot with the selected banner', () => {
		const state = resolveAdSlotState(adSettings(), 'catalog_top', GUEST, NOW);
		assert.equal(state.visible, true);
		assert.equal(state.slotConfig?.provider, 'custom');
		assert.equal(state.customBanner?.id, BANNER.id);
		assert.equal(state.rtbContainerId, '');
	});

	it('hides a custom slot for subscribers when hideForSubscribers is on', () => {
		const state = resolveAdSlotState(adSettings(), 'catalog_top', SUBSCRIBER, NOW);
		assert.equal(state.visible, false);
	});

	it('resolves a visible RTB slot with its container id', () => {
		const settings = adSettings({
			placements: {
				...adSettings().placements,
				catalog_top: placement({ provider: 'yandex_rtb', yandexBlockId: 'R-A-123456-1' })
			}
		});
		const state = resolveAdSlotState(settings, 'catalog_top', GUEST, NOW);
		assert.equal(state.visible, true);
		assert.equal(state.customBanner, null);
		assert.equal(state.rtbContainerId, 'yandex_rtb_R-A-123456-1_catalog_top');
	});

	it('hides a slot when ads are off or settings are missing', () => {
		assert.equal(
			resolveAdSlotState(adSettings({ adsEnabled: false }), 'catalog_top', GUEST, NOW).visible,
			false
		);
		assert.deepEqual(resolveAdSlotState(null, 'catalog_top', GUEST, NOW), {
			visible: false,
			slotConfig: null,
			customBanner: null,
			rtbContainerId: ''
		});
	});

	it('rejects an iframe provider without a URL', () => {
		const placements = adSettings().placements;
		const settings = adSettings({
			placements: {
				...placements,
				catalog_top: placement({ provider: 'external_iframe', iframeUrl: '' })
			}
		});
		assert.equal(resolveAdSlotState(settings, 'catalog_top', GUEST, NOW).visible, false);
	});
});
