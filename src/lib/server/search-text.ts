import { adminStrings, strings } from '$lib/shared/constants';
import type { SearchResultGroup, SearchResultItem } from '$lib/shared/lib/search';

const INTERFACE_GROUP_LIMIT = 50;
const ADMIN_GROUP_LIMIT = 60;
const PROTECTED_INTERFACE_TOPS = new Set(['profile', 'profileMoments', 'notifications']);

interface SearchTextLeaf {
	path: string[];
	value: string;
}

function flattenStrings(value: unknown, path: string[] = []): SearchTextLeaf[] {
	if (typeof value === 'string') return value.trim() ? [{ path, value }] : [];
	if (Array.isArray(value))
		return value.flatMap((item, index) => flattenStrings(item, [...path, String(index)]));
	if (!value || typeof value !== 'object') return [];
	return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
		flattenStrings(child, [...path, key])
	);
}

const CONTEXT_LABELS: Record<string, string> = {
	common: 'Общее',
	layout: 'Интерфейс',
	errors: 'Ошибки',
	auth: 'Вход',
	home: 'Главная',
	books: 'Книги',
	about: 'О сайте',
	community: 'Сообщество',
	privacy: 'Политика конфиденциальности',
	terms: 'Условия использования',
	donors: 'Топы',
	downloads: 'Загрузки',
	nav: 'Навигация',
	breadcrumbs: 'Навигация',
	player: 'Плеер',
	bookmarks: 'Закладки',
	clipPage: 'Клип',
	profile: 'Профиль',
	profileMoments: 'Мои предложения',
	history: 'История',
	volume: 'Тома',
	support: 'Поддержка',
	share: 'Поделиться',
	settings: 'Настройки',
	subscription: 'Подписка',
	broadcasts: 'Трансляции',
	ads: 'Реклама',
	authModal: 'Вход',
	comments: 'Комментарии',
	filterBar: 'Фильтры',
	overlay: 'Интерфейс',
	seo: 'SEO',
	showcase: 'Витрина',
	ui: 'Интерфейс',
	helpers: 'Интерфейс',
	search: 'Поиск',
	notifications: 'Уведомления'
};

const TOP_LEVEL_HREFS: Record<string, string> = {
	auth: '/auth',
	books: '/books',
	about: '/about',
	community: '/community',
	privacy: '/privacy',
	terms: '/terms',
	donors: '/donors',
	downloads: '/downloads',
	player: '/settings?section=audio',
	bookmarks: '/bookmarks',
	clipPage: '/bookmarks',
	profile: '/profile',
	profileMoments: '/profile/moments',
	history: '/history',
	volume: '/books',
	support: '/support',
	settings: '/settings',
	subscription: '/subscription',
	broadcasts: '/broadcasts',
	authModal: '/auth',
	notifications: '/notifications'
};

function contextLabel(path: string[]): string {
	return CONTEXT_LABELS[path[0] ?? ''] ?? 'Текст сайта';
}

const PROFILE_STATS_TAB_BY_KEY: Record<string, string> = {
	statsTabDonations: 'donations',
	statsDonationAmount: 'donations',
	statsDonationPlaceHint: 'donations',
	statsTabListening: 'listening',
	statsListeningHours: 'listening',
	statsTabStreaks: 'streaks',
	streaksHeading: 'streaks',
	streaksSubtitle: 'streaks',
	visitsStreakLabel: 'streaks',
	listeningStreakLabel: 'streaks',
	streakCurrentSuffix: 'streaks',
	streakMaxLabel: 'streaks',
	streakMaxPeriodLabel: 'streaks',
	statsStreakPlaceHint: 'streaks'
};

function settingsSectionForKey(key: string): string | null {
	const lower = key.toLowerCase();
	if (
		lower.includes('mirror') ||
		lower.includes('domain') ||
		lower.includes('host') ||
		lower.includes('switching') ||
		lower === 'networksection'
	)
		return 'network';
	if (
		lower.includes('storage') ||
		lower.includes('cache') ||
		lower.includes('offline') ||
		lower.includes('connection') ||
		lower.includes('pwawarm') ||
		lower.includes('statusonline') ||
		lower.includes('statusoffline') ||
		lower.includes('pwa')
	)
		return 'storage';
	if (
		lower.includes('sync') ||
		lower.includes('queue') ||
		lower.includes('operation') ||
		lower.includes('toastsynced') ||
		lower.includes('toastsync')
	)
		return 'sync';
	if (lower.includes('appearance') || lower.includes('snowfall') || lower.includes('снеж'))
		return 'appearance';
	if (
		lower === 'audiosection' ||
		lower.includes('seekstep') ||
		lower.includes('playbackrate') ||
		lower.includes('autoadvance') ||
		lower.includes('wakelock') ||
		lower.includes('reducemotion') ||
		lower.includes('toastseekstep') ||
		lower.includes('toastplaybackrate') ||
		lower.includes('toastautoadvance') ||
		lower.includes('toastreducemotion') ||
		lower.includes('toastwakelock')
	)
		return 'audio';
	return null;
}

function interfaceHref(path: string[]): string {
	const top = path[0] ?? '';
	const base = TOP_LEVEL_HREFS[top] ?? '/';
	if (top === 'search' && path[1] === 'settingsSections') {
		const section = strings.search.settingsSections[Number(path[2])]?.id;
		if (section) return '/settings?section=' + section;
	}
	if (top === 'notifications') {
		const category = path[1] ?? '';
		if (category === 'broadcasts' || category === 'proposals' || category === 'important') {
			return '/notifications?category=' + category;
		}
		if (category === 'readFilter') return '/notifications?filter=read';
	}
	if (top === 'profile') {
		const tab = PROFILE_STATS_TAB_BY_KEY[path[1] ?? ''];
		return tab ? base + '?tab=' + tab : base;
	}
	if (top === 'settings') {
		const section = settingsSectionForKey(path[1] ?? '');
		return section ? base + '?section=' + section : base;
	}
	return base;
}

function adminHref(path: string[]): string {
	const key = path.join('.').toLowerCase();
	if (key.includes('broadcast') || key.includes('sticker')) return '/admin/broadcasts';
	if (key.includes('subscription') || key.includes('balance')) return '/admin/subscriptions';
	if (key.includes('analytic') || key.includes('stat')) return '/admin/analytics';
	if (key.includes('error') || key.includes('diagnostic')) return '/admin/errors';
	if (key.includes('media')) return '/admin/media';
	if (key.includes('moment') || key.includes('illustration')) return '/admin/moments';
	if (key.includes('notification') || key.includes('push')) return '/admin/notifications';
	if (key.includes('site') || key.includes('translator') || key.includes('mirror'))
		return '/admin/site';
	if (
		key.includes('content') ||
		key.includes('book') ||
		key.includes('chapter') ||
		key.includes('volume')
	)
		return '/admin/content';
	if (
		key.includes('user') ||
		key.includes('role') ||
		key.includes('block') ||
		key.includes('grant')
	)
		return '/admin/users';
	if (key.includes('chat')) return '/admin/chat';
	return '/admin';
}

function rankLeaf(leaf: SearchTextLeaf, needle: string): number {
	const value = leaf.value.toLowerCase();
	if (value === needle) return 0;
	if (value.startsWith(needle)) return 1;
	if (value.includes(needle)) return 2;
	return 3;
}

function matchingLeaves(query: string, leaves: SearchTextLeaf[]): SearchTextLeaf[] {
	const needle = query.trim().toLowerCase();
	const tokens = needle.split(/\s+/).filter(Boolean);
	if (!needle || tokens.length === 0) return [];
	return leaves
		.filter((leaf) => {
			const haystack = (leaf.value + ' ' + contextLabel(leaf.path)).toLowerCase();
			return tokens.every((token) => haystack.includes(token));
		})
		.sort(
			(a, b) =>
				rankLeaf(a, needle) - rankLeaf(b, needle) ||
				a.value.length - b.value.length ||
				a.value.localeCompare(b.value, 'ru')
		);
}

function textItem(
	leaf: SearchTextLeaf,
	prefix: string,
	href: string,
	subtitle: string,
	anchor?: string
): SearchResultItem {
	const value = leaf.value.length > 200 ? leaf.value.slice(0, 199).trimEnd() + '…' : leaf.value;
	return {
		id: prefix + '-' + leaf.path.join('-'),
		title: value,
		subtitle,
		href,
		...(anchor ? { anchor } : {})
	};
}

/** All user-facing strings (strings.ts) searchable as interface text, plus admin strings for staff. */
export function searchTextGroups(
	query: string,
	viewer: { signedIn: boolean; isAdmin: boolean }
): SearchResultGroup[] {
	const groups: SearchResultGroup[] = [];
	const interfaceLeaves = flattenStrings(strings).filter(
		(leaf) => viewer.signedIn || !PROTECTED_INTERFACE_TOPS.has(leaf.path[0] ?? '')
	);
	const interfaceItems = matchingLeaves(query, interfaceLeaves)
		.slice(0, INTERFACE_GROUP_LIMIT)
		.map((leaf) => {
			const subtitle = [contextLabel(leaf.path), 'Текст интерфейса'].join(' · ');
			const anchor = leaf.path[0] === 'profile' ? 'activity-stats' : undefined;
			return textItem(leaf, 'text', interfaceHref(leaf.path), subtitle, anchor);
		});
	if (interfaceItems.length > 0) groups.push({ key: 'interface', items: interfaceItems });

	if (viewer.isAdmin) {
		const adminLeaves = flattenStrings(adminStrings);
		const adminItems = matchingLeaves(query, adminLeaves)
			.slice(0, ADMIN_GROUP_LIMIT)
			.map((leaf) =>
				textItem(leaf, 'admin-text', adminHref(leaf.path), 'Админка · Текст интерфейса')
			);
		if (adminItems.length > 0) groups.push({ key: 'admin', items: adminItems });
	}
	return groups;
}

/** Pure helper for tests. */
export function flattenSearchTextLeaves(value: unknown): SearchTextLeaf[] {
	return flattenStrings(value);
}
