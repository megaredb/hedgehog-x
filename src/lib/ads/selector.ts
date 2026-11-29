import {
	AD_PLACEMENT_IDS,
	AD_PLACEMENT_META,
	DEFAULT_AD_SETTINGS,
	type AdPlacementConfig,
	type AdPlacementId,
	type AdProviderKind,
	type AdSettings,
	type CustomAdBanner
} from './types';

const VALID_PROVIDERS = new Set<AdProviderKind>(['custom', 'yandex_rtb', 'external_iframe']);
const VALID_PLACEMENTS = new Set<string>(AD_PLACEMENT_IDS);
const YANDEX_BLOCK_RE = /^[A-Za-z0-9_-]{3,64}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function cleanAdUrl(value: unknown, allowRelative = false): string {
	if (typeof value !== 'string') return '';
	const trimmed = value.trim().slice(0, 1024);
	if (!trimmed) return '';
	if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
		return trimmed;
	}
	try {
		const url = new URL(trimmed);
		if (url.protocol === 'https:' || url.protocol === 'http:') {
			return url.toString();
		}
		return '';
	} catch {
		return '';
	}
}

function cleanHttpsUrl(value: unknown): string {
	if (typeof value !== 'string') return '';
	const trimmed = value.trim().slice(0, 1024);
	if (!trimmed) return '';
	try {
		const url = new URL(trimmed);
		return url.protocol === 'https:' ? url.toString() : '';
	} catch {
		return '';
	}
}

function normalizeProvider(value: unknown): AdProviderKind {
	return typeof value === 'string' && VALID_PROVIDERS.has(value as AdProviderKind)
		? (value as AdProviderKind)
		: 'custom';
}

function normalizePlacementConfig(placement: AdPlacementId, raw: unknown): AdPlacementConfig {
	const row = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
	const defaultHeight = AD_PLACEMENT_META[placement].defaultHeightPx;
	const parsedHeight = Number(row.heightPx);
	const heightPx = Number.isFinite(parsedHeight)
		? Math.max(60, Math.min(420, Math.round(parsedHeight)))
		: defaultHeight;
	const rawBlock = String(row.yandexBlockId ?? '').trim();

	return {
		enabled: row.enabled !== false,
		provider: normalizeProvider(row.provider),
		yandexBlockId: YANDEX_BLOCK_RE.test(rawBlock) ? rawBlock : '',
		iframeUrl: cleanHttpsUrl(row.iframeUrl),
		heightPx
	};
}

export function normalizeAdSettings(value: unknown): AdSettings {
	const row = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
	const rawPlacements =
		row.placements && typeof row.placements === 'object'
			? (row.placements as Record<string, unknown>)
			: {};

	const placements = {} as Record<AdPlacementId, AdPlacementConfig>;
	for (const id of AD_PLACEMENT_IDS) {
		placements[id] = normalizePlacementConfig(id, rawPlacements[id]);
	}

	const rawBanners = Array.isArray(row.banners) ? row.banners : [];
	const seenIds = new Set<string>();
	const banners: CustomAdBanner[] = [];

	for (const [index, entry] of rawBanners.slice(0, 30).entries()) {
		if (!entry || typeof entry !== 'object') continue;
		const item = entry as Record<string, unknown>;
		const title = String(item.title ?? '')
			.trim()
			.slice(0, 120);
		if (!title) continue;

		let id = String(item.id ?? '')
			.trim()
			.slice(0, 64);
		if (!id || seenIds.has(id)) id = `banner-${index + 1}`;
		seenIds.add(id);

		const rawPlacement = String(item.placement ?? 'all').trim();
		const placement: AdPlacementId | 'all' = VALID_PLACEMENTS.has(rawPlacement)
			? (rawPlacement as AdPlacementId)
			: 'all';

		const rawWeight = Number(item.weight);
		const weight = Number.isFinite(rawWeight)
			? Math.max(1, Math.min(100, Math.round(rawWeight)))
			: 10;

		const rawAccent = String(item.accentColor ?? '').trim();
		const accentColor = HEX_COLOR_RE.test(rawAccent) ? rawAccent : '';

		banners.push({
			id,
			enabled: item.enabled !== false,
			placement,
			title,
			description: String(item.description ?? '')
				.trim()
				.slice(0, 260),
			ctaLabel:
				String(item.ctaLabel ?? '')
					.trim()
					.slice(0, 40) || 'Подробнее',
			targetUrl: cleanAdUrl(item.targetUrl, true),
			imageUrl: cleanAdUrl(item.imageUrl, true),
			accentColor,
			weight
		});
	}

	return {
		adsEnabled: row.adsEnabled === true,
		hideForSubscribers: row.hideForSubscribers !== false,
		placements,
		banners
	};
}

export function shouldShowAdPlacement(
	settings: AdSettings | null | undefined,
	placement: AdPlacementId,
	viewer: { subscriptionActive: boolean; isAdmin: boolean }
): boolean {
	if (!settings || !settings.adsEnabled) return false;
	if (settings.hideForSubscribers && (viewer.subscriptionActive || viewer.isAdmin)) return false;
	const slot = settings.placements[placement];
	if (!slot || !slot.enabled) return false;
	if (slot.provider === 'yandex_rtb') return Boolean(slot.yandexBlockId);
	if (slot.provider === 'external_iframe') return Boolean(slot.iframeUrl);
	return settings.banners.some(
		(banner) => banner.enabled && (banner.placement === 'all' || banner.placement === placement)
	);
}

/**
 * Picks a custom banner for the given placement using weighted deterministic selection.
 */
export function selectCustomBanner(
	banners: CustomAdBanner[],
	placement: AdPlacementId,
	seed = 0
): CustomAdBanner | null {
	const eligible = banners.filter(
		(banner) => banner.enabled && (banner.placement === 'all' || banner.placement === placement)
	);
	if (eligible.length === 0) return null;
	if (eligible.length === 1) return eligible[0];

	const totalWeight = eligible.reduce((sum, b) => sum + Math.max(1, b.weight), 0);
	const normalizedSeed = Math.abs(Math.floor(seed)) % totalWeight;
	let cursor = 0;
	for (const banner of eligible) {
		cursor += Math.max(1, banner.weight);
		if (normalizedSeed < cursor) return banner;
	}
	return eligible[0];
}

export function cloneDefaultAdSettings(): AdSettings {
	return structuredClone(DEFAULT_AD_SETTINGS);
}
