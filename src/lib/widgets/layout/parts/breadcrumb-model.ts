import { strings } from '$lib/shared/constants';

export type BreadcrumbCrumb = {
	segment: string;
	title: string;
	href: string;
	isLast: boolean;
};

export type BreadcrumbTitles = {
	bookTitle?: string | null;
	volumeTitle?: string | null;
	pageBookTitle?: string | null;
	pageVolumeTitle?: string | null;
	broadcastTitle?: string | null;
};

export type BreadcrumbAccess = {
	canViewAdmin?: boolean;
};

export type BreadcrumbTrailItem = { kind: 'crumb'; crumb: BreadcrumbCrumb } | { kind: 'ellipsis' };

const breadcrumbTranslations = strings.breadcrumbs as unknown as Record<string, string>;

export function pathnameSegments(pathname: string): string[] {
	return pathname.split('/').filter(Boolean);
}

/**
 * Builds breadcrumb crumbs from a pathname. Book/volume titles come from the
 * live Dexie query first, then the page data fallback; raw ids are never shown.
 */
export function buildBreadcrumbs(
	pathname: string,
	titles: BreadcrumbTitles = {},
	access: BreadcrumbAccess = {}
): BreadcrumbCrumb[] {
	const segments = pathnameSegments(pathname);
	const bookId = segments[0] === 'books' && segments[1] ? segments[1] : null;
	const volumeId = segments[0] === 'books' && segments[2] ? segments[2] : null;

	return segments.map((segment, i) => {
		let title: string;
		const isBroadcastChild = segments[0] === 'broadcasts' && i === 1;
		if (segment === bookId) {
			title = titles.bookTitle || titles.pageBookTitle || strings.breadcrumbs.book;
		} else if (segment === volumeId) {
			title = titles.volumeTitle || titles.pageVolumeTitle || strings.breadcrumbs.volume;
		} else if (isBroadcastChild && segment === 'new') {
			title = strings.broadcasts.newPageTitle;
		} else if (isBroadcastChild) {
			title = titles.broadcastTitle || strings.breadcrumbs.broadcastFallback;
		} else if (segments[0] === 'bookmarks' && i === 1) {
			// Public shared bookmark: never show the raw link id.
			title = strings.breadcrumbs.sharedBookmark;
		} else if (segment === 'admin' && !access.canViewAdmin) {
			// Do not disclose the admin panel label to guests / non-admin users.
			title = strings.breadcrumbs.unknown;
		} else if (breadcrumbTranslations[segment]) {
			title = breadcrumbTranslations[segment];
		} else {
			// Never expose a raw URL segment or database ID as a breadcrumb label.
			title = strings.breadcrumbs.unknown;
		}

		return {
			segment,
			title,
			href: '/' + segments.slice(0, i + 1).join('/'),
			isLast: i === segments.length - 1
		};
	});
}

/**
 * Collapsing rule of the trail: short paths and the first/last two crumbs stay;
 * a single ellipsis stands in for the swallowed middle.
 */
export function buildBreadcrumbTrail(crumbs: BreadcrumbCrumb[]): BreadcrumbTrailItem[] {
	const trail: BreadcrumbTrailItem[] = [];
	crumbs.forEach((crumb, i) => {
		if (crumbs.length <= 3 || i === 0 || i >= crumbs.length - 2) {
			trail.push({ kind: 'crumb', crumb });
		} else if (i === 1) {
			trail.push({ kind: 'ellipsis' });
		}
	});
	return trail;
}
