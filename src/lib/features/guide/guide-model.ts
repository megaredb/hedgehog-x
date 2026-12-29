import { strings } from '$lib/shared/constants';
import type { GuideSettings, GuideStepId } from '$lib/shared/types';

type GuideStaticPath =
	| '/'
	| '/books'
	| '/bookmarks'
	| '/history'
	| '/downloads'
	| '/profile'
	| '/notifications'
	| '/subscription'
	| '/support'
	| '/broadcasts'
	| '/settings';

export type GuideStepRoute =
	| { kind: 'stay' }
	| { kind: 'static'; path: GuideStaticPath; query?: string }
	| { kind: 'book' }
	| { kind: 'volume'; tab?: 'chapters' | 'illustrations' };

export interface GuideStep {
	id: GuideStepId;
	title: string;
	description: string;
	target: string | readonly string[] | null;
	route: GuideStepRoute;
	audioUrl: string;
}

export const GUIDE_SEARCH_QUERY = 'Паладин';

const stay: GuideStepRoute = { kind: 'stay' };
const staticRoute = (path: GuideStaticPath, query?: string): GuideStepRoute => ({
	kind: 'static',
	path,
	query
});

const GUIDE_BASE_STEPS: readonly Omit<GuideStep, 'audioUrl'>[] = [
	{
		id: 'welcome',
		title: strings.guide.steps.welcome.title,
		description: strings.guide.steps.welcome.description,
		target: null,
		route: stay
	},
	{
		id: 'search',
		title: strings.guide.steps.search.title,
		description: strings.guide.steps.search.description,
		target: '[data-guide="global-search"]',
		route: stay
	},
	{
		id: 'searchResults',
		title: strings.guide.steps.searchResults.title,
		description: strings.guide.steps.searchResults.description,
		target: ['#global-search-results [role="option"]', '#global-search-input'],
		route: staticRoute('/books')
	},
	{
		id: 'catalog',
		title: strings.guide.steps.catalog.title,
		description: strings.guide.steps.catalog.description,
		target: '[data-guide="catalog-grid"] a[data-slot="book-card"]',
		route: staticRoute('/books')
	},
	{
		id: 'book',
		title: strings.guide.steps.book.title,
		description: strings.guide.steps.book.description,
		target: '#volumes a[data-slot="book-card"]',
		route: { kind: 'book' }
	},
	{
		id: 'volume',
		title: strings.guide.steps.volume.title,
		description: strings.guide.steps.volume.description,
		target: '[data-guide="volume-tabs"]',
		route: { kind: 'volume' }
	},
	{
		id: 'chapters',
		title: strings.guide.steps.chapters.title,
		description: strings.guide.steps.chapters.description,
		target: '[data-guide="volume-chapters"] li[id^="chapter-"]',
		route: { kind: 'volume' }
	},
	{
		id: 'player',
		title: strings.guide.steps.player.title,
		description: strings.guide.steps.player.description,
		target: '[data-slot="audio-player"]',
		route: { kind: 'volume' }
	},
	{
		id: 'preciseSeek',
		title: strings.guide.steps.preciseSeek.title,
		description: strings.guide.steps.preciseSeek.description,
		target: '[data-guide="audio-seek"]',
		route: { kind: 'volume' }
	},
	{
		id: 'moments',
		title: strings.guide.steps.moments.title,
		description: strings.guide.steps.moments.description,
		target: '[data-guide="moment-submit"]',
		route: { kind: 'volume', tab: 'illustrations' }
	},
	{
		id: 'chapterDownload',
		title: strings.guide.steps.chapterDownload.title,
		description: strings.guide.steps.chapterDownload.description,
		target: '[data-guide="volume-chapters"] button[aria-label^="Скачать"]',
		route: { kind: 'volume', tab: 'chapters' }
	},
	{
		id: 'bookmarks',
		title: strings.guide.steps.bookmarks.title,
		description: strings.guide.steps.bookmarks.description,
		target: ['[data-guide="bookmarks-filters"]', '[data-guide="bookmarks-empty"]'],
		route: staticRoute('/bookmarks')
	},
	{
		id: 'history',
		title: strings.guide.steps.history.title,
		description: strings.guide.steps.history.description,
		target: ['[data-slot="history-summary"]', '[data-guide="history-empty"]'],
		route: staticRoute('/history')
	},
	{
		id: 'downloads',
		title: strings.guide.steps.downloads.title,
		description: strings.guide.steps.downloads.description,
		target: [
			'[data-guide="downloads-saved"] [data-slot="empty-description"]',
			'[data-guide="downloads-saved"] [data-guide="download-volume-summary"]'
		],
		route: staticRoute('/downloads')
	},
	{
		id: 'pwa',
		title: strings.guide.steps.pwa.title,
		description: strings.guide.steps.pwa.description,
		target: '[data-guide="pwa-offline"]',
		route: staticRoute('/settings', '?section=storage')
	},
	{
		id: 'profile',
		title: strings.guide.steps.profile.title,
		description: strings.guide.steps.profile.description,
		target: '[data-guide="profile-place-card"]',
		route: staticRoute('/profile')
	},
	{
		id: 'notifications',
		title: strings.guide.steps.notifications.title,
		description: strings.guide.steps.notifications.description,
		target: '[data-slot="tabs"]',
		route: staticRoute('/notifications')
	},
	{
		id: 'notificationSettings',
		title: strings.guide.steps.notificationSettings.title,
		description: strings.guide.steps.notificationSettings.description,
		target: '[data-guide="notification-telegram"]',
		route: staticRoute('/settings', '?section=notifications')
	},
	{
		id: 'subscription',
		title: strings.guide.steps.subscription.title,
		description: strings.guide.steps.subscription.description,
		target: '[data-guide="subscription-status"]',
		route: staticRoute('/subscription')
	},
	{
		id: 'support',
		title: strings.guide.steps.support.title,
		description: strings.guide.steps.support.description,
		target: '[data-guide="support-intro"]',
		route: staticRoute('/support')
	},
	{
		id: 'walletLink',
		title: strings.guide.steps.walletLink.title,
		description: strings.guide.steps.walletLink.description,
		target: '[data-guide="ton-wallet-connect"]',
		route: staticRoute('/support')
	},

	{
		id: 'boosty',
		title: strings.guide.steps.boosty.title,
		description: strings.guide.steps.boosty.description,
		target: '[data-guide="boosty-modal"]',
		route: staticRoute('/support')
	},
	{
		id: 'telegramQr',
		title: strings.guide.steps.telegramQr.title,
		description: strings.guide.steps.telegramQr.description,
		target: '[data-guide="support-card-qr"]',
		route: staticRoute('/support')
	},
	{
		id: 'broadcasts',
		title: strings.guide.steps.broadcasts.title,
		description: strings.guide.steps.broadcasts.description,
		target: '[data-slot="tabs"]',
		route: staticRoute('/broadcasts')
	},
	{
		id: 'finale',
		title: strings.guide.steps.finale.title,
		description: strings.guide.steps.finale.description,
		target: null,
		route: stay
	}
] as const;

export const GUIDE_STEPS: readonly GuideStep[] = GUIDE_BASE_STEPS.map((step) => ({
	...step,
	audioUrl: ''
}));

const GUIDE_STEP_DEFINITIONS = new Map<GuideStepId, GuideStep>(
	GUIDE_STEPS.map((step) => [step.id, step])
);

/** Applies admin-configured order, enabled flags, texts and audio to the fixed step definitions. */
export function buildGuideSteps(settings: GuideSettings | null | undefined): readonly GuideStep[] {
	if (!settings || !Array.isArray(settings.steps)) return GUIDE_STEPS.map((step) => ({ ...step }));
	const result: GuideStep[] = [];
	const seen = new Set<GuideStepId>();
	for (const configured of settings.steps) {
		if (seen.has(configured.id) || configured.enabled === false) continue;
		const definition = GUIDE_STEP_DEFINITIONS.get(configured.id);
		if (!definition) continue;
		seen.add(configured.id);
		result.push({
			...definition,
			title: configured.title.trim() || definition.title,
			description: configured.description.trim() || definition.description,
			audioUrl: configured.audioUrl.trim()
		});
	}
	// Older/missing configs (e.g. after a new step ships) keep the new step visible.
	for (const definition of GUIDE_STEPS) {
		if (!seen.has(definition.id) && !settings.steps.some((s) => s.id === definition.id)) {
			result.push({ ...definition });
		}
	}
	return result;
}

function pathnameFromHref(href: string): string | null {
	try {
		return new URL(href, 'https://guide.invalid').pathname;
	} catch {
		return null;
	}
}

function decodePathPart(value: string): string {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
}

/** Finds the first book id among links from the current document. */
export function pickGuideBookId(hrefs: readonly string[]): string | null {
	for (const href of hrefs) {
		const pathname = pathnameFromHref(href);
		if (!pathname) continue;
		const parts = pathname.split('/').filter(Boolean);
		if (parts.length === 2 && parts[0] === 'books') return decodePathPart(parts[1]);
	}
	return null;
}

/** Finds the first volume of the book among the links on its page. */
export function pickGuideVolumeId(hrefs: readonly string[], bookId: string): string | null {
	for (const href of hrefs) {
		const pathname = pathnameFromHref(href);
		if (!pathname) continue;
		const parts = pathname.split('/').filter(Boolean);
		if (parts.length === 3 && parts[0] === 'books' && decodePathPart(parts[1]) === bookId) {
			return decodePathPart(parts[2]);
		}
	}
	return null;
}

export interface GuideRect {
	left: number;
	top: number;
	right: number;
	bottom: number;
	width: number;
	height: number;
}

export interface GuideViewport {
	width: number;
	height: number;
}

export interface GuidePanelSize {
	width: number;
	height: number;
}

export interface GuidePanelPlacement {
	left: number;
	top: number;
}

export function computeGuidePanelPlacement(
	target: GuideRect | null,
	viewport: GuideViewport,
	panel: GuidePanelSize,
	gap = 16,
	margin = 16
): GuidePanelPlacement {
	const width = Math.max(0, Math.min(panel.width, viewport.width - margin * 2));
	const height = Math.max(0, panel.height);
	if (!target) {
		return {
			left: Math.max(margin, (viewport.width - width) / 2),
			top: Math.max(margin, (viewport.height - height) / 2)
		};
	}
	const maxLeft = Math.max(margin, viewport.width - width - margin);
	const maxTop = Math.max(margin, viewport.height - height - margin);
	const left = Math.min(maxLeft, Math.max(margin, target.left + target.width / 2 - width / 2));
	const below = target.bottom + gap;
	if (below + height <= viewport.height - margin) return { left, top: below };
	const above = target.top - gap - height;
	if (above >= margin) return { left, top: above };
	const right = target.right + gap;
	if (right + width <= viewport.width - margin) {
		return { left: right, top: Math.min(maxTop, Math.max(margin, target.top)) };
	}
	const leftSide = target.left - gap - width;
	if (leftSide >= margin) {
		return { left: leftSide, top: Math.min(maxTop, Math.max(margin, target.top)) };
	}
	return { left, top: Math.min(maxTop, Math.max(margin, viewport.height - height - margin)) };
}

export function clampGuideStepIndex(index: number, total = GUIDE_STEPS.length): number {
	if (!Number.isFinite(index)) return 0;
	return Math.max(0, Math.min(Math.trunc(index), Math.max(0, total - 1)));
}

export function guideTargetIsVisible(rect: Pick<GuideRect, 'width' | 'height'> | null): boolean {
	return Boolean(rect && rect.width > 0 && rect.height > 0);
}
