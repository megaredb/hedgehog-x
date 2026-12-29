import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_AD_SETTINGS } from '$lib/entities/ad';
import {
	buildBankPreview,
	buildCryptoPreview,
	buildSitePageDataJson,
	buildSiteTabSearch,
	buildTelegramPreview,
	cloneAdSettings,
	createEmptySitePreview,
	createEmptySiteSupport,
	createSiteAdBanner,
	createSiteContentState,
	createSiteTranslatorFormState,
	hasUnsavedSiteChanges,
	isSiteContentPageKey,
	moveItem,
	orderedTranslatorList,
	parseSitePageTab,
	siteContentSnapshot,
	syncTranslatorOrder,
	applyWalletNetwork,
	toggleSiteCryptoCoin,
	type SitePagesSource,
	type SiteTranslatorRow
} from './site-page';

function pages(): SitePagesSource {
	return {
		about: {
			title: 'О проекте',
			intro: 'Интро',
			content: 'Контент',
			data: {
				feedbackUrl: 'https://t.me/hedgehoginc',
				authorName: 'Автор',
				developers: [],
				credits: [],
				sectionOrder: ['developers', 'credits', 'translators']
			}
		},
		support: {
			title: 'Поддержать',
			intro: 'Интро',
			content: 'Контент',
			data: {
				support: {
					...createEmptySiteSupport(),
					boostyTitle: 'Boosty',
					telegramWalletAddress: 'UQ-demo'
				}
			}
		},
		community: {
			title: 'Сообщество',
			intro: 'Интро',
			content: 'Контент',
			data: {
				communityLinks: [
					{
						enabled: true,
						title: 'Канал',
						description: '',
						url: 'https://t.me/x',
						icon: 'telegram'
					}
				],
				benefits: [{ enabled: true, title: 'Бонус', description: '', icon: 'sparkles' }]
			}
		}
	};
}

function translator(id: string, overrides: Partial<SiteTranslatorRow> = {}): SiteTranslatorRow {
	return {
		id,
		name: 'Имя ' + id,
		role: 'редактор',
		userId: null,
		description: 'Описание',
		links: [],
		enabled: true,
		...overrides
	};
}

describe('site tab routing helpers', () => {
	it('accepts only known tab literals and falls back to about', () => {
		assert.equal(parseSitePageTab('support'), 'support');
		assert.equal(parseSitePageTab('settings'), 'settings');
		assert.equal(parseSitePageTab('ads'), 'ads');
		assert.equal(parseSitePageTab('unknown'), 'about');
		assert.equal(parseSitePageTab(null), 'about');
		assert.equal(parseSitePageTab(undefined), 'about');
	});

	it('separates content tabs from settings and ads', () => {
		assert.equal(isSiteContentPageKey('about'), true);
		assert.equal(isSiteContentPageKey('support'), true);
		assert.equal(isSiteContentPageKey('community'), true);
		assert.equal(isSiteContentPageKey('ads'), false);
		assert.equal(isSiteContentPageKey('settings'), false);
	});

	it('replaces only the tab param and keeps the rest of the query', () => {
		const url = new URL('https://example.test/admin/site?foo=1&tab=about&bar=2');
		assert.equal(buildSiteTabSearch(url, 'ads'), '?foo=1&tab=ads&bar=2');
		assert.equal(
			buildSiteTabSearch(new URL('https://example.test/admin/site'), 'about'),
			'?tab=about'
		);
	});
});

describe('site content state', () => {
	it('fills the historical defaults and clones loaded arrays', () => {
		const source = pages();
		const state = createSiteContentState(source);
		assert.deepEqual(state.about.sectionOrder, ['developers', 'credits', 'translators']);
		assert.equal(state.about.authorEnabled, true);
		assert.equal(state.about.authorLogoUrl, '');
		assert.equal(state.support.title, 'Поддержать');
		assert.deepEqual(state.community.links, source.community.data.communityLinks);
		state.community.links[0].title = 'Изменено';
		assert.equal(source.community.data.communityLinks?.[0].title, 'Канал');
		assert.equal(state.support.boostyUrl, '');
		assert.notEqual(state.support.cards, state.support.wallets);
	});

	it('falls back to the default about order and an empty support payload', () => {
		const source = pages();
		delete source.about.data.sectionOrder;
		delete source.support.data.support;
		const state = createSiteContentState(source);
		assert.deepEqual(state.about.sectionOrder, ['translators', 'developers', 'credits']);
		assert.equal(state.support.boostyEnabled, true);
		assert.equal(state.support.boostyUrl, '');
		assert.deepEqual(state.support.cards, []);
	});

	it('builds the savePage data JSON for each tab', () => {
		const state = createSiteContentState(pages());
		const about = JSON.parse(buildSitePageDataJson('about', state));
		assert.deepEqual(Object.keys(about), [
			'feedbackUrl',
			'authorEnabled',
			'authorName',
			'authorLogoUrl',
			'developers',
			'credits',
			'sectionOrder'
		]);
		assert.equal(about.authorName, 'Автор');
		const support = JSON.parse(buildSitePageDataJson('support', state));
		assert.deepEqual(Object.keys(support), ['support']);
		assert.equal(support.support.boostyUrl, '');
		assert.equal('title' in support.support, false);
		const community = JSON.parse(buildSitePageDataJson('community', state));
		assert.equal(community.communityLinks.length, 1);
		assert.equal(community.benefits.length, 1);
		assert.equal('content' in community, false);
	});

	it('snapshots a single content tab and compares dirty guards', () => {
		const state = createSiteContentState(pages());
		assert.equal(siteContentSnapshot(state, 'about'), JSON.stringify(state.about));
		const flags = {
			adDirty: true,
			adPending: false,
			pageDirty: { about: true, support: false, community: false },
			pagePending: false
		};
		assert.equal(hasUnsavedSiteChanges('ads', flags), true);
		assert.equal(hasUnsavedSiteChanges('about', flags), true);
		assert.equal(hasUnsavedSiteChanges('support', flags), false);
		assert.equal(hasUnsavedSiteChanges('settings', flags), false);
		assert.equal(hasUnsavedSiteChanges('ads', { ...flags, adPending: true }), false);
		assert.equal(hasUnsavedSiteChanges('about', { ...flags, pagePending: true }), false);
	});
});

describe('site previews', () => {
	it('starts previews from the neutral QR placeholder', () => {
		const preview = createEmptySitePreview();
		assert.equal(preview.qrValue, '');
		assert.equal(preview.copyLabel, 'Копировать');
		assert.equal(preview.colorFrom, '#0b84ff');
		assert.equal(preview.marqueeRepeat, 2);
	});

	it('mirrors the telegram preview payload', () => {
		const preview = buildTelegramPreview('UQ-demo');
		assert.equal(preview.qrValue, 'UQ-demo');
		assert.equal(preview.title, 'Telegram');
		assert.equal(preview.centerLogo, 'gram');
		assert.equal(preview.marqueeRepeat, 2);
		assert.equal(preview.colorFrom, '#0b84ff');
	});

	it('uses the network palette for wallets when custom colours are absent', () => {
		const preview = buildCryptoPreview({
			enabled: true,
			network: 'ton',
			coins: ['ton', 'usdt'],
			address: 'UQ-wallet',
			qrUrl: '',
			colorFrom: '',
			colorMid: '',
			colorTo: ''
		});
		assert.equal(preview.qrValue, 'UQ-wallet');
		assert.equal(preview.title, 'ton');
		assert.equal(preview.colorFrom, '#DCEEEB');
		assert.equal(preview.accent, '#66D9FF');
		assert.deepEqual(preview.coins, ['ton', 'usdt']);
		assert.equal(preview.flat, true);
		assert.equal(preview.centerLogo, 'network');
		assert.equal(preview.network, 'ton');
	});

	it('falls back to bank defaults and the number QR value', () => {
		const preview = buildBankPreview({
			enabled: true,
			brand: '',
			label: '',
			number: '0000 1111',
			payUrl: '',
			qrUrl: '',
			colorFrom: '',
			colorMid: '',
			colorTo: ''
		});
		assert.equal(preview.qrValue, '0000 1111');
		assert.equal(preview.copyValue, '0000 1111');
		assert.equal(preview.title, 'Банковская карта');
		assert.equal(preview.colorFrom, '#0f172a');
		assert.equal(preview.colorMid, '#1e3a8a');
		assert.equal(preview.colorTo, '#312e81');
	});
});

describe('site reorder helpers', () => {
	it('moves an item without mutating the input', () => {
		const source = ['a', 'b', 'c', 'd'];
		assert.deepEqual(moveItem(source, 0, 2), ['b', 'c', 'a', 'd']);
		assert.deepEqual(moveItem(source, 3, 1), ['a', 'd', 'b', 'c']);
		assert.deepEqual(moveItem(source, 1, 99), ['a', 'c', 'd', 'b']);
		assert.deepEqual(moveItem(source, 2, 2), ['a', 'b', 'c', 'd']);
		assert.deepEqual(moveItem(source, 9, 0), ['a', 'b', 'c', 'd']);
		assert.deepEqual(source, ['a', 'b', 'c', 'd']);
	});

	it('drops coins that do not belong to the new wallet network', () => {
		assert.deepEqual(applyWalletNetwork('bitcoin', ['ton', 'eth', 'btc']), ['btc']);
		assert.deepEqual(applyWalletNetwork('ethereum', ['ton']), ['eth']);
		assert.deepEqual(applyWalletNetwork('tron', ['trx', 'usdt']), ['trx', 'usdt']);
	});

	it('toggles wallet coins but never removes the last selected one', () => {
		assert.deepEqual(toggleSiteCryptoCoin(['ton'], 'usdt'), ['ton', 'usdt']);
		assert.deepEqual(toggleSiteCryptoCoin(['ton', 'usdt'], 'ton'), ['usdt']);
		assert.deepEqual(toggleSiteCryptoCoin(['ton'], 'ton'), ['ton']);
	});

	it('creates a new ad banner with the historical defaults', () => {
		const banner = createSiteAdBanner('banner-1234');
		assert.equal(banner.id, 'banner-1234');
		assert.equal(banner.enabled, true);
		assert.equal(banner.placement, 'all');
		assert.equal(banner.mediaType, 'image');
		assert.equal(banner.weight, 10);
		assert.equal(banner.ctaLabel, 'Подробнее');
	});
});

describe('site translator state', () => {
	it('creates drafts, links, enabled flags and order from translators', () => {
		const list = [
			translator('a', { role: null, userId: 'u1' }),
			translator('b', { enabled: false })
		];
		const state = createSiteTranslatorFormState(list);
		assert.deepEqual(state.order, ['a', 'b']);
		assert.deepEqual(state.drafts.a, {
			name: 'Имя a',
			role: '',
			userId: 'u1',
			description: 'Описание'
		});
		assert.equal(state.enabled.b, false);
		assert.deepEqual(state.links.a, []);
		assert.equal(state.newEnabled, true);
		assert.deepEqual(state.dirty, {});
	});

	it('keeps the saved order, skips stale ids and appends new translators', () => {
		const list = [translator('a'), translator('b'), translator('c')];
		assert.deepEqual(
			orderedTranslatorList(list, ['c', 'gone', 'a']).map((item) => item.id),
			['c', 'a', 'b']
		);
		assert.deepEqual(
			orderedTranslatorList(list, []).map((item) => item.id),
			['a', 'b', 'c']
		);
	});

	it('syncs the order without changing the array when it already matches', () => {
		const order = ['b', 'a'];
		assert.equal(syncTranslatorOrder(order, ['a', 'b']), order);
		assert.deepEqual(syncTranslatorOrder(['b', 'gone'], ['a', 'b']), ['b', 'a']);
		assert.deepEqual(syncTranslatorOrder(['c', 'b', 'a'], ['a', 'b']), ['b', 'a']);
	});
});

describe('cloneAdSettings', () => {
	it('copies a reactive-like proxy without DataCloneError and stays independent', () => {
		const proxied = new Proxy(DEFAULT_AD_SETTINGS, {});
		assert.throws(() => structuredClone(proxied));
		const cloned = cloneAdSettings(proxied);
		assert.notEqual(cloned, DEFAULT_AD_SETTINGS);
		assert.deepEqual(cloned, DEFAULT_AD_SETTINGS);
		assert.notEqual(cloned.placements, DEFAULT_AD_SETTINGS.placements);
		cloned.adsEnabled = !cloned.adsEnabled;
		assert.equal(DEFAULT_AD_SETTINGS.adsEnabled, false);
	});
});
