import {
	Bell,
	BookOpen,
	Bug,
	ChartColumn,
	Clock,
	Globe,
	Image,
	MessageSquare,
	LayoutDashboard,
	Radio,
	Users,
	Wallet
} from '@lucide/svelte';
import {
	ADMIN_NAV_ENTRIES,
	type AdminNavHref,
	type AdminNavIcon,
	type AdminNavItem
} from './admin-nav';

/** Lucide imports live apart from the pure nav helpers so unit tests never load .svelte. */
const ADMIN_NAV_ICONS: Record<AdminNavHref, AdminNavIcon> = {
	'/admin': LayoutDashboard,
	'/admin/content': BookOpen,
	'/admin/media': Image,
	'/admin/moments': Clock,
	'/admin/broadcasts': Radio,
	'/admin/chat': MessageSquare,
	'/admin/subscriptions': Wallet,
	'/admin/users': Users,
	'/admin/notifications': Bell,
	'/admin/analytics': ChartColumn,
	'/admin/errors': Bug,
	'/admin/site': Globe
};

export const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = ADMIN_NAV_ENTRIES.map((entry) => ({
	...entry,
	icon: ADMIN_NAV_ICONS[entry.href]
}));
