import { strings } from '$lib/shared/constants';

export type GuideStepId =
	| 'welcome'
	| 'search'
	| 'catalog'
	| 'book'
	| 'volume'
	| 'chapters'
	| 'bookmarks'
	| 'history'
	| 'downloads'
	| 'profile'
	| 'notifications'
	| 'subscription'
	| 'broadcasts'
	| 'finale';

export type GuideStepRoute =
	| { kind: 'stay' }
	| {
			kind: 'static';
			path:
				| '/'
				| '/books'
				| '/bookmarks'
				| '/history'
				| '/downloads'
				| '/profile'
				| '/notifications'
				| '/subscription'
				| '/broadcasts';
	  }
	| { kind: 'book' }
	| { kind: 'volume' };

export interface GuideStep {
	id: GuideStepId;
	title: string;
	description: string;
	target: string | null;
	route: GuideStepRoute;
}

const stay: GuideStepRoute = { kind: 'stay' };
const staticRoute = (
	path:
		| '/'
		| '/books'
		| '/bookmarks'
		| '/history'
		| '/downloads'
		| '/profile'
		| '/notifications'
		| '/subscription'
		| '/broadcasts'
): GuideStepRoute => ({ kind: 'static', path });

export const GUIDE_STEPS: readonly GuideStep[] = [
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
		id: 'catalog',
		title: strings.guide.steps.catalog.title,
		description: strings.guide.steps.catalog.description,
		target: 'main h1',
		route: staticRoute('/books')
	},
	{
		id: 'book',
		title: strings.guide.steps.book.title,
		description: strings.guide.steps.book.description,
		target: '#volumes',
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
		target: '[data-guide="volume-chapters"]',
		route: { kind: 'volume' }
	},
	{
		id: 'bookmarks',
		title: strings.guide.steps.bookmarks.title,
		description: strings.guide.steps.bookmarks.description,
		target: 'main h1',
		route: staticRoute('/bookmarks')
	},
	{
		id: 'history',
		title: strings.guide.steps.history.title,
		description: strings.guide.steps.history.description,
		target: 'main h1',
		route: staticRoute('/history')
	},
	{
		id: 'downloads',
		title: strings.guide.steps.downloads.title,
		description: strings.guide.steps.downloads.description,
		target: 'main h1',
		route: staticRoute('/downloads')
	},
	{
		id: 'profile',
		title: strings.guide.steps.profile.title,
		description: strings.guide.steps.profile.description,
		target: 'main h1',
		route: staticRoute('/profile')
	},
	{
		id: 'notifications',
		title: strings.guide.steps.notifications.title,
		description: strings.guide.steps.notifications.description,
		target: 'main h1',
		route: staticRoute('/notifications')
	},
	{
		id: 'subscription',
		title: strings.guide.steps.subscription.title,
		description: strings.guide.steps.subscription.description,
		target: 'main h1',
		route: staticRoute('/subscription')
	},
	{
		id: 'broadcasts',
		title: strings.guide.steps.broadcasts.title,
		description: strings.guide.steps.broadcasts.description,
		target: 'main h1',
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
	const left = Math.min(maxLeft, Math.max(margin, target.left + target.width / 2 - width / 2));
	const below = target.bottom + gap;
	if (below + height <= viewport.height - margin) return { left, top: below };
	const above = target.top - gap - height;
	if (above >= margin) return { left, top: above };
	return { left, top: Math.max(margin, viewport.height - height - margin) };
}

export function clampGuideStepIndex(index: number, total = GUIDE_STEPS.length): number {
	if (!Number.isFinite(index)) return 0;
	return Math.max(0, Math.min(Math.trunc(index), Math.max(0, total - 1)));
}

export function guideTargetIsVisible(rect: Pick<GuideRect, 'width' | 'height'> | null): boolean {
	return Boolean(rect && rect.width > 0 && rect.height > 0);
}
