import type { SiteSocialLink } from '$lib/shared/types';

/** Shared card surface of the author block and PersonCard. */
export const ABOUT_CARD_CLASS =
	'group relative overflow-hidden rounded-2xl border border-border/50 bg-card shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-primary/20 hover:shadow-md';

/** `enabled` is optional on legacy saved links: only an explicit false hides a link. */
export function enabledSocialLinks(
	links: readonly SiteSocialLink[] | null | undefined
): SiteSocialLink[] {
	return (links ?? []).filter((link) => link.enabled !== false);
}
