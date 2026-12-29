import { adminStrings } from '$lib/shared/constants';
import {
	CRYPTO_NETWORK_COLORS,
	CRYPTO_NETWORK_COINS,
	DEFAULT_ABOUT_SECTION_ORDER,
	type CryptoCoin,
	type CryptoNetwork,
	type SiteAboutSection,
	type SiteBankCard,
	type SiteBenefit,
	type SiteCryptoWallet,
	type SiteLink,
	type SitePageData,
	type SitePerson,
	type SiteSocialLink,
	type SiteSupportSettings,
	type SocialIconType
} from '$lib/shared/types';
import type { AdSettings, CustomAdBanner } from '$lib/entities/ad';

/** Tabs of the admin site screen; `tab` in the URL picks the visible one. */
export type SitePageKey = 'about' | 'support' | 'community' | 'ads' | 'settings' | 'guide';
export type SiteContentPageKey = 'about' | 'support' | 'community';
export type SiteContentState = {
	about: SiteAboutState;
	support: SiteSupportState;
	community: SiteCommunityState;
};

export interface SiteAboutState {
	title: string;
	intro: string;
	content: string;
	feedbackUrl: string;
	authorEnabled: boolean;
	authorName: string;
	authorLogoUrl: string;
	developers: SitePerson[];
	credits: SitePerson[];
	sectionOrder: SiteAboutSection[];
}

export interface SiteSupportState extends SiteSupportSettings {
	title: string;
	intro: string;
	content: string;
}

export interface SiteCommunityState {
	title: string;
	intro: string;
	content: string;
	links: SiteLink[];
	benefits: SiteBenefit[];
}

/** Structural subset of a loaded site page that the admin form needs. */
export interface SitePageSource {
	title: string;
	intro: string;
	content: string;
	data: SitePageData;
}

export interface SitePagesSource {
	about: SitePageSource;
	support: SitePageSource;
	community: SitePageSource;
}

export interface SiteDirtyFlags {
	adDirty: boolean;
	adPending: boolean;
	pageDirty: Record<SiteContentPageKey, boolean>;
	pagePending: boolean;
	guideDirty?: boolean;
	guidePending?: boolean;
}

export const SITE_PAGE_KEYS: readonly SitePageKey[] = [
	'about',
	'support',
	'community',
	'ads',
	'settings',
	'guide'
];

export const SITE_PAGE_TAB_LABELS: Record<SitePageKey, string> = {
	about: adminStrings.siteTabAbout,
	support: adminStrings.siteTabSupport,
	community: adminStrings.siteTabCommunity,
	ads: adminStrings.siteTabAds,
	settings: adminStrings.siteTabSettings,
	guide: adminStrings.siteTabGuide
};

export function isSiteContentPageKey(key: string): key is SiteContentPageKey {
	return key === 'about' || key === 'support' || key === 'community';
}

/** Unknown `?tab=` values fall back to the first tab instead of breaking the page. */
export function parseSitePageTab(value: string | null | undefined): SitePageKey {
	return SITE_PAGE_KEYS.find((key) => key === value) ?? 'about';
}

/** Keeps unrelated query params intact and replaces only the active tab. */
export function buildSiteTabSearch(url: URL, tab: SitePageKey): string {
	const params = new URLSearchParams(url.searchParams);
	params.set('tab', tab);
	return '?' + params.toString();
}

/** Shared drag state for the reorderable about blocks (developers, credits, translators). */
export interface SiteBlockDragState {
	key: SiteAboutSection | null;
	over: SiteAboutSection | null;
}

export type SitePersonKind = 'developer' | 'credit';

/** Mirrors the historical empty support payload of the page (blank, not the public default). */
export function createEmptySiteSupport(): SiteSupportSettings {
	return {
		boostyEnabled: true,
		boostyUrl: '',
		boostyTitle: '',
		boostyDescription: '',
		boostyCardLabel: '',
		broadcastBoostyEnabled: true,
		cards: [],
		broadcastCardsEnabled: true,
		wallets: [],
		telegramWalletEnabled: false,
		telegramWalletAddress: ''
	};
}

/** Builds the editable drafts from the server pages, filling the historical defaults. */
export function createSiteContentState(pages: SitePagesSource): SiteContentState {
	const aboutData = pages.about.data;
	return {
		about: {
			title: pages.about.title,
			intro: pages.about.intro,
			content: pages.about.content,
			feedbackUrl: aboutData.feedbackUrl ?? '',
			authorEnabled: aboutData.authorEnabled !== false,
			authorName: aboutData.authorName ?? '',
			authorLogoUrl: aboutData.authorLogoUrl ?? '',
			developers: structuredClone(aboutData.developers ?? []) as SitePerson[],
			credits: structuredClone(aboutData.credits ?? []) as SitePerson[],
			sectionOrder: structuredClone(
				aboutData.sectionOrder ?? [...DEFAULT_ABOUT_SECTION_ORDER]
			) as SiteAboutSection[]
		},
		support: {
			title: pages.support.title,
			intro: pages.support.intro,
			content: pages.support.content,
			...structuredClone(pages.support.data.support ?? createEmptySiteSupport())
		},
		community: {
			title: pages.community.title,
			intro: pages.community.intro,
			content: pages.community.content,
			links: structuredClone(pages.community.data.communityLinks ?? []) as SiteLink[],
			benefits: structuredClone(pages.community.data.benefits ?? []) as SiteBenefit[]
		}
	};
}

/** JSON written into the hidden `data` input of `?/savePage`. */
export function buildSitePageDataJson(key: SiteContentPageKey, state: SiteContentState): string {
	if (key === 'about') {
		const about = state.about;
		return JSON.stringify({
			feedbackUrl: about.feedbackUrl,
			authorEnabled: about.authorEnabled,
			authorName: about.authorName,
			authorLogoUrl: about.authorLogoUrl,
			developers: about.developers,
			credits: about.credits,
			sectionOrder: about.sectionOrder
		});
	}
	if (key === 'support') {
		const support = state.support;
		return JSON.stringify({
			support: {
				boostyEnabled: support.boostyEnabled,
				boostyUrl: support.boostyUrl,
				boostyTitle: support.boostyTitle,
				boostyDescription: support.boostyDescription,
				boostyCardLabel: support.boostyCardLabel,
				broadcastBoostyEnabled: support.broadcastBoostyEnabled,
				cards: support.cards,
				broadcastCardsEnabled: support.broadcastCardsEnabled,
				wallets: support.wallets,
				telegramWalletEnabled: support.telegramWalletEnabled,
				telegramWalletAddress: support.telegramWalletAddress
			}
		});
	}
	const community = state.community;
	return JSON.stringify({ communityLinks: community.links, benefits: community.benefits });
}

export function siteContentSnapshot(state: SiteContentState, key: SiteContentPageKey): string {
	return JSON.stringify(state[key]);
}

/** The unsaved-content guard applies to the ads tab and to the three content tabs. */
export function hasUnsavedSiteChanges(activePage: SitePageKey, flags: SiteDirtyFlags): boolean {
	if (activePage === 'ads') return flags.adDirty && !flags.adPending;
	if (isSiteContentPageKey(activePage)) return flags.pageDirty[activePage] && !flags.pagePending;
	if (activePage === 'guide') return Boolean(flags.guideDirty && !flags.guidePending);
	return false;
}

export type SitePreviewData = {
	qrValue: string;
	copyValue: string;
	copyLabel: string;
	title: string;
	hint: string;
	colorFrom: string;
	colorTo: string;
	colorMid?: string;
	colorEnd?: string;
	accent: string;
	flat?: boolean;
	light?: boolean;
	marqueeRepeat?: number;
	coins?: CryptoCoin[];
	centerLogo?: 'gram' | 'network';
	network?: CryptoNetwork;
};

/** Initial support-card preview, matching the page defaults before a card is clicked. */
export function createEmptySitePreview(): SitePreviewData {
	return {
		qrValue: '',
		copyValue: '',
		copyLabel: adminStrings.siteQrCopy,
		title: adminStrings.siteQrTitle,
		hint: adminStrings.siteQrHint,
		colorFrom: '#0b84ff',
		colorTo: '#2d9cff',
		colorMid: '#2d9cff',
		colorEnd: '#087cf5',
		accent: '#55b7ff',
		marqueeRepeat: 2
	};
}

export function buildTelegramPreview(address: string): SitePreviewData {
	return {
		qrValue: address,
		copyValue: address,
		copyLabel: adminStrings.siteCopyAddressLabel,
		title: 'Telegram',
		hint: adminStrings.siteCopyAddressHint,
		colorFrom: '#0b84ff',
		colorTo: '#2d9cff',
		colorMid: '#2d9cff',
		colorEnd: '#087cf5',
		accent: '#55b7ff',
		marqueeRepeat: 2,
		centerLogo: 'gram'
	};
}

export function buildCryptoPreview(wallet: SiteCryptoWallet): SitePreviewData {
	const palette = CRYPTO_NETWORK_COLORS[wallet.network];
	return {
		qrValue: wallet.address,
		copyValue: wallet.address,
		copyLabel: adminStrings.siteCopyAddressLabel,
		title: wallet.network,
		hint: adminStrings.siteCopyAddressShortHint,
		colorFrom: wallet.colorFrom || palette.card,
		colorMid: wallet.colorMid || palette.card,
		colorTo: wallet.colorTo || palette.card,
		accent: palette.accent,
		flat: true,
		light: true,
		marqueeRepeat: 2,
		coins: wallet.coins,
		centerLogo: 'network',
		network: wallet.network
	};
}

export function buildBankPreview(card: SiteBankCard): SitePreviewData {
	return {
		qrValue: card.payUrl || card.number,
		copyValue: card.number,
		copyLabel: adminStrings.siteCopyCardLabel,
		title: card.label || adminStrings.siteBankCardFallbackTitle,
		hint: adminStrings.siteCopyCardHint,
		colorFrom: card.colorFrom || '#0f172a',
		colorMid: card.colorMid || card.colorTo || '#1e3a8a',
		colorTo: card.colorTo || '#312e81',
		accent: card.colorTo || '#312e81',
		marqueeRepeat: 3
	};
}

export function newSiteAdBannerId(): string {
	return `banner-${globalThis.crypto?.randomUUID?.().slice(0, 8) ?? Date.now()}`;
}

export function createSiteAdBanner(id: string): CustomAdBanner {
	return {
		id,
		enabled: true,
		placement: 'all',
		title: '',
		description: '',
		ctaLabel: adminStrings.siteBannerDefaultCta,
		targetUrl: '',
		imageUrl: '',
		videoUrl: '',
		mediaType: 'image',
		accentColor: '',
		weight: 10
	};
}

/**
 * `$state` proxies cannot be passed to structuredClone (DataCloneError).
 * Ad settings are a JSON-only model, so a JSON round-trip is a safe detached copy.
 */
export function cloneAdSettings(settings: AdSettings): AdSettings {
	return JSON.parse(JSON.stringify(settings)) as AdSettings;
}

/** Same splice-then-insert semantics as the page drag handlers; never mutates the input. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
	if (from === to || from < 0 || from >= items.length) return [...items];
	const next = [...items];
	const [moved] = next.splice(from, 1);
	if (moved === undefined) return [...items];
	next.splice(Math.min(to, next.length), 0, moved);
	return next;
}

/** A wallet always keeps at least one coin that belongs to the selected network. */
export function applyWalletNetwork(
	network: CryptoNetwork,
	coins: readonly CryptoCoin[]
): CryptoCoin[] {
	const allowed = CRYPTO_NETWORK_COINS[network];
	const kept = coins.filter((coin) => allowed.includes(coin));
	return kept.length > 0 ? kept : [allowed[0]];
}

/** Keeps at least one coin selected when toggling the active one off. */
export function toggleSiteCryptoCoin(coins: readonly CryptoCoin[], coin: CryptoCoin): CryptoCoin[] {
	if (coins.includes(coin)) {
		if (coins.length === 1) return coins as CryptoCoin[];
		return coins.filter((item) => item !== coin);
	}
	return [...coins, coin];
}

export const SOCIAL_ICON_LABELS: Record<SocialIconType, string> = {
	vk: 'VK',
	telegram: 'Telegram',
	discord: 'Discord',
	boosty: 'Boosty',
	github: 'GitHub',
	website: adminStrings.socialWebsiteLabel
};

export interface SiteTranslatorRow {
	id: string;
	name: string;
	role: string | null;
	userId: string | null;
	description: string | null;
	links: SiteSocialLink[];
	enabled: boolean;
}

export interface SiteTranslatorDraft {
	name: string;
	role: string;
	userId: string;
	description: string;
}

export interface SiteTranslatorFormState {
	drafts: Record<string, SiteTranslatorDraft>;
	links: Record<string, SiteSocialLink[]>;
	enabled: Record<string, boolean>;
	dirty: Record<string, boolean>;
	pending: Record<string, boolean>;
	saved: Record<string, boolean>;
	order: string[];
	newLinks: SiteSocialLink[];
	newEnabled: boolean;
	newOpen: boolean;
}

export function translatorDraft(translator: SiteTranslatorRow): SiteTranslatorDraft {
	return {
		name: translator.name,
		role: translator.role ?? '',
		userId: translator.userId ?? '',
		description: translator.description ?? ''
	};
}

export function createSiteTranslatorFormState(
	translators: readonly SiteTranslatorRow[]
): SiteTranslatorFormState {
	return {
		drafts: Object.fromEntries(translators.map((item) => [item.id, translatorDraft(item)])),
		links: Object.fromEntries(translators.map((item) => [item.id, structuredClone(item.links)])),
		enabled: Object.fromEntries(translators.map((item) => [item.id, item.enabled])),
		dirty: {},
		pending: {},
		saved: {},
		order: translators.map((item) => item.id),
		newLinks: [],
		newEnabled: true,
		newOpen: false
	};
}

/** Follows the saved order, then appends translators that were added after it. */
export function orderedTranslatorList<T extends { id: string }>(
	translators: readonly T[],
	order: readonly string[]
): T[] {
	const byId = new Map(translators.map((translator) => [translator.id, translator]));
	const items = order.flatMap((id) => {
		const translator = byId.get(id);
		return translator ? [translator] : [];
	});
	for (const translator of translators) {
		if (!order.includes(translator.id)) items.push(translator);
	}
	return items;
}

/** Drops removed ids and appends new ones; returns the same array when nothing changed. */
export function syncTranslatorOrder(order: string[], ids: readonly string[]): string[] {
	const known = new Set(ids);
	const next = order.filter((id) => known.has(id));
	for (const id of ids) if (!next.includes(id)) next.push(id);
	const unchanged = next.length === order.length && next.every((id, index) => id === order[index]);
	return unchanged ? order : next;
}
