/** Pure helpers of the ad banner and ad schedule editors. */
import type { AdMediaType } from '$lib/entities/ad';
import { adminStrings } from '$lib/shared/constants';

/** Editable banner text fields and their server-side length limits. */
export const AD_BANNER_TEXT_LIMITS = {
	title: 120,
	description: 260,
	ctaLabel: 40,
	targetUrl: 1024
} as const;

export type AdBannerTextField = keyof typeof AD_BANNER_TEXT_LIMITS;

/** Collapses whitespace, trims and clamps contenteditable text to the field limit. */
export function normalizeAdBannerText(
	field: AdBannerTextField,
	raw: string | null | undefined
): string {
	const collapsed = (raw ?? '').replace(/\s+/g, ' ').trim();
	return collapsed.slice(0, AD_BANNER_TEXT_LIMITS[field]);
}

/** Accent palette of the banner editor; the empty value means "no accent". */
export const AD_BANNER_ACCENT_COLORS = [
	'',
	'#10b981',
	'#f59e0b',
	'#6366f1',
	'#0ea5e9',
	'#f43f5e'
] as const;

export function adBannerAccentLabel(color: string): string {
	return color ? adminStrings.adBannerAccentColorPrefix + color : adminStrings.adBannerNoAccent;
}

/** Inline background for the banner card; an empty string keeps the default surface. */
export function adBannerAccentBackground(color: string): string {
	return color ? `background: linear-gradient(135deg, ${color}22, transparent 70%);` : '';
}

/** Inline style of a palette swatch button. */
export function adBannerAccentSwatch(color: string): string {
	return color ? `background: ${color}; border-color: ${color};` : 'background: transparent;';
}

/** Inline style of the banner preview card (fixed minimum height + accent wash). */
export function adBannerCardStyle(height: number, color: string): string {
	return `min-height: ${height}px; ${adBannerAccentBackground(color)}`;
}

/** Replace/remove action labels for the media preview overlay. */
export function adBannerMediaLabels(mediaType: AdMediaType): { replace: string; remove: string } {
	return mediaType === 'video'
		? { replace: adminStrings.adBannerReplaceVideo, remove: adminStrings.adBannerDeleteVideo }
		: { replace: adminStrings.adBannerReplaceImage, remove: adminStrings.adBannerDeleteImage };
}

/** Adds/removes a weekday (1 = Monday … 7 = Sunday); returns sorted, deduplicated days. */
export function toggleAdScheduleDay(days: readonly number[], day: number): number[] {
	const next = days.includes(day) ? days.filter((value) => value !== day) : [...days, day];
	return [...new Set(next)].sort((a, b) => a - b);
}
