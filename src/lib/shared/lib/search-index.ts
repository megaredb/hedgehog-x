import { strings } from '$lib/shared/constants';
import { SEARCH_GROUP_LIMIT, type SearchResultGroup } from '$lib/shared/lib/search';

export type SearchStaticGroupKey = 'pages' | 'menu' | 'settings';
export type SearchStaticAccess = 'guest' | 'user' | 'admin';

export interface SearchStaticEntry {
	id: string;
	group: SearchStaticGroupKey;
	title: string;
	subtitle?: string;
	href: string;
	keywords?: string;
	access?: SearchStaticAccess;
}

/** Viewer facts used to decide which static entries may be offered. */
export interface SearchStaticViewer {
	signedIn: boolean;
	isAdmin: boolean;
	donorsVisible: boolean;
}

const MENU_ENTRIES: SearchStaticEntry[] = [
	{
		id: 'menu-home',
		group: 'menu',
		title: strings.breadcrumbs.home,
		href: '/',
		keywords: 'главная home стартовая страница'
	},
	{
		id: 'menu-catalog',
		group: 'menu',
		title: strings.nav.catalog,
		href: '/books',
		keywords: 'каталог книги библиотека'
	},
	{
		id: 'menu-broadcasts',
		group: 'menu',
		title: strings.breadcrumbs.broadcasts,
		href: '/broadcasts',
		keywords: 'трансляции эфиры записи'
	},
	{
		id: 'menu-bookmarks',
		group: 'menu',
		title: strings.nav.bookmarks,
		href: '/bookmarks',
		keywords: 'закладки сохранённые фрагменты'
	},
	{
		id: 'menu-history',
		group: 'menu',
		title: strings.nav.history,
		href: '/history',
		keywords: 'история прослушивания'
	},
	{
		id: 'menu-downloads',
		group: 'menu',
		title: strings.nav.downloads,
		href: '/downloads',
		keywords: 'загрузки скачанные офлайн'
	},
	{
		id: 'menu-notifications',
		group: 'menu',
		title: strings.nav.notifications,
		href: '/notifications',
		keywords: 'уведомления',
		access: 'user'
	},
	{
		id: 'menu-users-top',
		group: 'menu',
		title: strings.nav.topUsers,
		href: '/donors',
		keywords: 'топ пользователей топ донатеров рейтинг'
	},
	{
		id: 'menu-subscription',
		group: 'menu',
		title: strings.breadcrumbs.subscription,
		href: '/subscription',
		keywords: 'подписка premium премиум доступ'
	},
	{
		id: 'menu-settings',
		group: 'menu',
		title: strings.nav.settings,
		href: '/settings',
		keywords: 'настройки'
	},
	{
		id: 'menu-profile',
		group: 'menu',
		title: strings.breadcrumbs.profile,
		href: '/profile',
		keywords: 'профиль аккаунт',
		access: 'user'
	},
	{
		id: 'menu-profile-moments',
		group: 'menu',
		title: strings.profileMoments.pageTitle,
		href: '/profile/moments',
		keywords: 'мои предложения таймкоды',
		access: 'user'
	},
	{
		id: 'menu-admin',
		group: 'menu',
		title: strings.breadcrumbs.admin,
		href: '/admin',
		keywords: 'админка администрирование управление',
		access: 'admin'
	}
];

const PAGE_ENTRIES: SearchStaticEntry[] = [
	{
		id: 'page-privacy',
		group: 'pages',
		title: strings.privacy.title,
		subtitle: strings.privacy.metaDescription,
		href: '/privacy',
		keywords: 'политика конфиденциальности персональные данные приватность'
	},
	{
		id: 'page-terms',
		group: 'pages',
		title: strings.terms.title,
		subtitle: strings.terms.metaDescription,
		href: '/terms',
		keywords: 'условия использования правила соглашение'
	},
	{
		id: 'page-donors',
		group: 'pages',
		title: strings.donors.pageTitle,
		subtitle: strings.donors.subtitle,
		href: '/donors',
		keywords: 'топ донатеров донаты поддержавшие'
	}
];

const SETTINGS_ENTRIES: SearchStaticEntry[] = strings.search.settingsSections.map((section) => ({
	id: `settings-${section.id}`,
	group: 'settings' as const,
	title: section.title,
	subtitle: section.description,
	href: `/settings?section=${section.id}`,
	keywords: section.keywords
}));

export const SEARCH_STATIC_ENTRIES: readonly SearchStaticEntry[] = [
	...MENU_ENTRIES,
	...PAGE_ENTRIES,
	...SETTINGS_ENTRIES
];

function isEntryAllowed(entry: SearchStaticEntry, viewer: SearchStaticViewer): boolean {
	if (entry.id === 'page-donors' && !viewer.donorsVisible && !viewer.isAdmin) return false;
	if (entry.access === 'admin') return viewer.isAdmin;
	if (entry.access === 'user') return viewer.signedIn;
	return true;
}

function matchesEntry(entry: SearchStaticEntry, tokens: string[]): boolean {
	const haystack = [entry.title, entry.subtitle ?? '', entry.keywords ?? '']
		.join(' ')
		.toLowerCase();
	return tokens.every((token) => haystack.includes(token));
}

function entryRank(entry: SearchStaticEntry, needle: string): number {
	const title = entry.title.toLowerCase();
	if (title === needle) return 0;
	if (title.startsWith(needle)) return 1;
	if (title.includes(needle)) return 2;
	return 3;
}

/**
 * Matches the static site catalogue (menu/pages/settings) and returns results that
 * the current viewer is allowed to open. Never touches the database.
 */
export function searchStaticEntries(
	query: string,
	viewer: SearchStaticViewer
): SearchStaticEntry[] {
	const needle = query.trim().toLowerCase();
	if (!needle) return [];
	const tokens = needle.split(/\s+/).filter(Boolean);
	return SEARCH_STATIC_ENTRIES.filter(
		(entry) => isEntryAllowed(entry, viewer) && matchesEntry(entry, tokens)
	).sort(
		(a, b) => entryRank(a, needle) - entryRank(b, needle) || a.title.localeCompare(b.title, 'ru')
	);
}

/** Static groups capped to the same per-group limit as the database results. */
export function searchStaticGroups(query: string, viewer: SearchStaticViewer): SearchResultGroup[] {
	const groups: SearchResultGroup[] = [];
	const byGroup = new Map<SearchStaticGroupKey, SearchResultGroup['items']>();
	for (const entry of searchStaticEntries(query, viewer)) {
		const items = byGroup.get(entry.group) ?? [];
		if (items.length >= SEARCH_GROUP_LIMIT) continue;
		items.push({
			id: entry.id,
			title: entry.title,
			...(entry.subtitle ? { subtitle: entry.subtitle } : {}),
			href: entry.href
		});
		byGroup.set(entry.group, items);
	}
	for (const key of ['pages', 'menu', 'settings'] as const) {
		const items = byGroup.get(key);
		if (items?.length) groups.push({ key, items });
	}
	return groups;
}
