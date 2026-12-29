import type { SiteBenefit, SiteBenefitIcon, SiteLink } from '$lib/shared/types';

/** Tone of a "why subscribe" benefit tile; unknown icons fall back to sparkles. */
export const COMMUNITY_BENEFIT_TONE: Record<SiteBenefitIcon, string> = {
	bell: 'text-warning-500 bg-warning-500/10',
	message: 'text-success-500 bg-success-500/10',
	sparkles: 'text-violet-500 bg-violet-500/10'
};

export function enabledCommunityLinks(links: readonly SiteLink[] | null | undefined): SiteLink[] {
	return (links ?? []).filter((link) => link.enabled);
}

export function enabledCommunityBenefits(
	benefits: readonly SiteBenefit[] | null | undefined
): SiteBenefit[] {
	return (benefits ?? []).filter((benefit) => benefit.enabled);
}

export function communityBenefitTone(icon: SiteBenefitIcon | string | null | undefined): string {
	if (icon && icon in COMMUNITY_BENEFIT_TONE) {
		return COMMUNITY_BENEFIT_TONE[icon as SiteBenefitIcon];
	}
	return COMMUNITY_BENEFIT_TONE.sparkles;
}
