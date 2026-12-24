import { formatLocalDateTime } from '$lib/shared/lib/utils';
import { strings } from '$lib/shared/constants';
import type { ThemeResolved } from './types';

const NAV_SECTION_HREFS = new Set(['/books', '/broadcasts', '/admin']);

/**
 * Active-link rule of the header navigation: the home link is exact, the
 * catalog/broadcasts/admin roots also match their nested routes, everything
 * else matches the pathname exactly.
 */
export function isNavHrefActive(pathname: string, href: string): boolean {
	if (href === '/') return pathname === '/';
	if (NAV_SECTION_HREFS.has(href)) return pathname === href || pathname.startsWith(`${href}/`);
	return pathname === href;
}

export function notificationBadgeText(count: number): string {
	return count > 99 ? '99+' : String(count);
}

/** The visible counter is part of the link text, so it is part of the accessible name too. */
export function notificationsAriaLabel(count: number, label: string): string {
	return count > 0 ? `${label} ${notificationBadgeText(count)}` : label;
}

export function syncQueueAriaLabel(count: number): string {
	return count > 0 ? `Очередь синхронизации ${count}` : 'Очередь синхронизации';
}

export type HeaderVisibilityInput = {
	pathname: string;
	scrollTop: number;
	delta: number;
	hidden: boolean;
};

/**
 * Scroll-hide state machine of the mobile header. The home showcase keeps its
 * header visible, near the top the header shows, and only a 6px directional
 * delta flips the state (small jitter keeps the previous value).
 */
export function nextHeaderHidden({
	pathname,
	scrollTop,
	delta,
	hidden
}: HeaderVisibilityInput): boolean {
	if (pathname === '/') return false;
	if (scrollTop < 96) return false;
	if (delta > 6) return true;
	if (delta < -6) return false;
	return hidden;
}

export type PremiumLabelInput = {
	active: boolean;
	lifetime: boolean;
	expiresAt?: string | null;
};

/** Title of the subscription CTA: the whole my-premium state in one string. */
export function premiumUntilLabel({ active, lifetime, expiresAt }: PremiumLabelInput): string {
	if (!active) return 'Оформить подписку';
	if (lifetime) return 'Бессрочный доступ';
	if (!expiresAt) return 'Подписка активна';
	const date = new Date(expiresAt);
	if (Number.isNaN(date.getTime())) return 'Подписка активна';
	return (
		'Подписка активна до ' +
		date
			.toLocaleDateString('ru-RU', {
				day: 'numeric',
				month: 'long',
				timeZone: 'Europe/Moscow'
			})
			.replace(/\s*г\.$/, '')
	);
}

/** Title and accessible name of a theme toggle for the currently resolved theme. */
export function themeToggleMeta(resolved: ThemeResolved): { title: string; ariaLabel: string } {
	return resolved === 'dark'
		? { title: strings.nav.lightTheme, ariaLabel: strings.nav.enableLightTheme }
		: { title: strings.nav.darkTheme, ariaLabel: strings.nav.enableDarkTheme };
}

/** Formats a scheduled broadcast start; an unparseable date falls back to «Скоро». */
export function formatScheduledAt(value: string, timeZone?: string): string {
	const formatted = formatLocalDateTime(value, { style: 'long', timeZone });
	return formatted === '—' ? 'Скоро' : formatted;
}
