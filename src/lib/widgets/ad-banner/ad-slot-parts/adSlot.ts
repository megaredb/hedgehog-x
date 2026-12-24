import type {
	AdPlacementConfig,
	AdPlacementId,
	AdSettings,
	CustomAdBanner
} from '$lib/entities/ad';
import { selectCustomBanner, shouldShowAdPlacement } from '$lib/entities/ad';

export interface AdSlotViewer {
	subscriptionActive: boolean;
	isAdmin: boolean;
}

export interface AdSlotState {
	visible: boolean;
	slotConfig: AdPlacementConfig | null;
	customBanner: CustomAdBanner | null;
	rtbContainerId: string;
}

/**
 * Minute-aligned deterministic seed: all slots rotate together, while the
 * placement salt keeps simultaneous placements from showing the same banner.
 */
export function adRotationSeed(now: Date, placement: AdPlacementId): number {
	return (
		Math.floor(now.getTime() / 60_000) +
		placement.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
	);
}

/** DOM id for the Yandex RTB container; empty when the block id is missing. */
export function yandexRtbContainerId(blockId: string, placement: AdPlacementId): string {
	return blockId ? `yandex_rtb_${blockId}_${placement}` : '';
}

/** The RTB header takes 28px out of the configured slot height. */
export function yandexRtbInnerHeightPx(heightPx: number): number {
	return Math.max(50, heightPx - 28);
}

export function isExternalAdTarget(url: string): boolean {
	return url.startsWith('http://') || url.startsWith('https://');
}

const ACCENT_HEX_RE = /^#[0-9a-fA-F]{6}$/;

/** Accepts only validated hex accents so the style stays an inline declaration. */
export function adBannerAccentBackground(accentColor: string): string | undefined {
	if (!ACCENT_HEX_RE.test(accentColor)) return undefined;
	return `background: linear-gradient(135deg, ${accentColor}1a, transparent 65%);`;
}

/** Everything the ad slot renders from: settings, viewer and the current tick. */
export function resolveAdSlotState(
	settings: AdSettings | null | undefined,
	placement: AdPlacementId,
	viewer: AdSlotViewer,
	now: Date
): AdSlotState {
	const slotConfig = settings?.placements[placement] ?? null;
	const visible = shouldShowAdPlacement(settings, placement, viewer, now);
	const customBanner =
		settings && slotConfig?.provider === 'custom'
			? selectCustomBanner(settings.banners, placement, adRotationSeed(now, placement))
			: null;

	return {
		visible,
		slotConfig,
		customBanner,
		rtbContainerId: yandexRtbContainerId(slotConfig?.yandexBlockId ?? '', placement)
	};
}
