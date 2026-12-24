import {
	Bell,
	BookOpen,
	Bookmark,
	Download,
	Heart,
	History,
	Home,
	Info,
	Radio,
	Trophy,
	Users
} from '@lucide/svelte';
import type { BroadcastInfo, NavGroup, SyncBadgeModel } from '$lib/widgets/header/parts';
import { buildBreadcrumbs } from '$lib/widgets/layout/parts';

/** Demo-only group set for the board: hrefs are hashes so clicks do not leave the board. */
export function demoNavGroups(activeHref = '#books'): NavGroup[] {
	const raw = [
		[
			{ href: '#home', icon: Home, label: 'Главная' },
			{ href: '#books', icon: BookOpen, label: 'Каталог' },
			{ href: '#broadcasts', icon: Radio, label: 'Трансляции' },
			{ href: '#bookmarks', icon: Bookmark, label: 'Закладки' },
			{ href: '#history', icon: History, label: 'История' },
			{ href: '#downloads', icon: Download, label: 'Загрузки' },
			{ href: '#notifications', icon: Bell, label: 'Уведомления' }
		],
		[
			{ href: '#community', icon: Users, label: 'Сообщество' },
			{ href: '#support', icon: Heart, label: 'Поддержать' },
			{ href: '#donors', icon: Trophy, label: 'Топ донатеров' },
			{ href: '#about', icon: Info, label: 'О сайте' }
		]
	];
	return raw.map((links) => ({
		links: links.map((link) => ({ ...link, active: link.href === activeHref }))
	}));
}

export const demoNotificationsHref = '#notifications';

export const demoUser = {
	id: 'demo-user',
	name: 'Анна Слушательница',
	image: null
};

export const demoSync: SyncBadgeModel = {
	show: true,
	status: 'idle',
	isSyncing: false,
	count: 3,
	ariaLabel: 'Очередь синхронизации 3'
};

export const demoSyncError: SyncBadgeModel = {
	show: true,
	status: 'error',
	isSyncing: false,
	count: 0,
	ariaLabel: 'Очередь синхронизации'
};

export const demoScheduledBroadcast: BroadcastInfo = {
	id: 'demo-scheduled-broadcast',
	title: 'Вечернее чтение: глава 12',
	coverUrl: null,
	listeners: 14,
	participants: [
		{ id: 'p1', name: 'Аня', image: null, premium: true },
		{ id: 'p2', name: 'Илья', image: null, premium: false },
		{ id: 'p3', name: 'Мария', image: null, premium: false },
		{ id: 'p4', name: 'Олег', image: null, premium: true }
	],
	kind: 'scheduled',
	scheduledStartAt: '2026-12-24T17:00:00.000Z',
	hostName: 'Анна Ведущая'
};

export const demoLiveBroadcast: BroadcastInfo = {
	id: 'demo-live-broadcast',
	title: 'Ночной эфир: читаем вместе',
	coverUrl: null,
	listeners: 5,
	participants: [
		{ id: 'p1', name: 'Аня', image: null, premium: true },
		{ id: 'p2', name: 'Илья', image: null, premium: false },
		{ id: 'p3', name: 'Мария', image: null, premium: false }
	],
	kind: 'live',
	scheduledStartAt: '2026-12-24T15:00:00.000Z',
	hostName: 'Анна Ведущая'
};

export const demoScheduledAtLabel = '24 декабря в 20:00';

export const demoBreadcrumbs = buildBreadcrumbs('/books/demo-book/demo-volume/chapters', {
	bookTitle: 'Властелин колец',
	volumeTitle: 'Братство Кольца'
});
