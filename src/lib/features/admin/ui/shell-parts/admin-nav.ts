import type { Component } from 'svelte';
import { adminStrings } from '$lib/shared/constants';

export type AdminNavIcon = Component<{ class?: string }>;

/** Pure description of the compact admin nav: order, hrefs and labels (no icon imports). */
export const ADMIN_NAV_ENTRIES = [
	{ href: '/admin', label: adminStrings.navOverview },
	{ href: '/admin/content', label: adminStrings.navContent },
	{ href: '/admin/media', label: 'Медиатека' },
	{ href: '/admin/moments', label: 'Моменты' },
	{ href: '/admin/broadcasts', label: adminStrings.navBroadcasts },
	{ href: '/admin/chat', label: 'Чат' },
	{ href: '/admin/subscriptions', label: adminStrings.navSubscriptions },
	{ href: '/admin/users', label: adminStrings.navUsers },
	{ href: '/admin/notifications', label: 'Уведомления' },
	{ href: '/admin/analytics', label: adminStrings.navAnalytics },
	{ href: '/admin/errors', label: adminStrings.navErrors },
	{ href: '/admin/site', label: adminStrings.navSite }
] as const;

export type AdminNavHref = (typeof ADMIN_NAV_ENTRIES)[number]['href'];

export interface AdminNavItem {
	href: AdminNavHref;
	label: string;
	icon: AdminNavIcon;
}

/** The overview tab is exact; every other section stays active on its nested routes. */
export function isAdminNavActive(href: string, pathname: string): boolean {
	return href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);
}

export interface AdminNavOverflow {
	canScrollLeft: boolean;
	canScrollRight: boolean;
}

const NAV_EDGE_THRESHOLD = 2;

/** Mirrors the original 2px edge tolerance of the horizontally scrollable nav. */
export function adminNavOverflow(input: {
	scrollLeft: number;
	clientWidth: number;
	scrollWidth: number;
}): AdminNavOverflow {
	return {
		canScrollLeft: input.scrollLeft > NAV_EDGE_THRESHOLD,
		canScrollRight: input.scrollLeft + input.clientWidth < input.scrollWidth - NAV_EDGE_THRESHOLD
	};
}

export interface AdminNavScrollMetrics {
	navLeft: number;
	navWidth: number;
	itemLeft: number;
	itemWidth: number;
	scrollLeft: number;
	clientWidth: number;
	scrollWidth: number;
}

/**
 * Left offset that centers the active nav item, clamped to the scrollable range.
 * Returns null when the nav does not overflow and therefore cannot scroll.
 */
export function adminNavScrollTarget(metrics: AdminNavScrollMetrics): number | null {
	if (metrics.scrollWidth <= metrics.clientWidth + 1) return null;
	const delta = metrics.itemLeft - metrics.navLeft - (metrics.navWidth - metrics.itemWidth) / 2;
	const maxScroll = Math.max(0, metrics.scrollWidth - metrics.clientWidth);
	return Math.max(0, Math.min(maxScroll, metrics.scrollLeft + delta));
}
