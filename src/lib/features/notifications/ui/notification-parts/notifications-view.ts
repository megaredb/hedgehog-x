import type { ImportantNotificationKind, NotificationCategory } from '$lib/entities/notification';

export type NotificationThumbKind = 'payment' | 'system' | 'proposal' | 'broadcast' | 'book';

/** Query string appended to the resolved /notifications path for a category tab. */
export function notificationCategoryQuery(
	category: NotificationCategory,
	importantKind?: ImportantNotificationKind | null
): string {
	if (category === 'important') {
		return '?category=important&kind=' + (importantKind ?? 'payment');
	}
	if (category === 'updates') return '';
	return '?category=' + category;
}

/** Current notifications URL with the read/unread filter switched and paging reset. */
export function notificationFilterHref(url: URL, filter: 'read' | 'unread'): string {
	const next = new URL(url);
	next.searchParams.delete('page');
	if (filter === 'read') next.searchParams.set('filter', 'read');
	else next.searchParams.delete('filter');
	return next.pathname + next.search;
}

/** Current notifications URL without the read filter and paging (show unread). */
export function notificationUnreadHref(url: URL): string {
	const next = new URL(url);
	next.searchParams.delete('filter');
	next.searchParams.delete('page');
	return next.pathname + next.search;
}

/** Notification date in Moscow time as dd.mm.yyyy; empty for an invalid value. */
export function formatNotificationDate(value: string): string {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return '';
	return new Intl.DateTimeFormat('ru-RU', {
		day: '2-digit',
		month: '2-digit',
		year: 'numeric',
		timeZone: 'Europe/Moscow'
	}).format(date);
}

/** Map a notification kind to the icon/cover branch of its thumbnail. */
export function notificationThumbKind(kind: string): NotificationThumbKind {
	if (kind === 'payment') return 'payment';
	if (kind === 'system') return 'system';
	if (kind === 'proposal') return 'proposal';
	if (kind === 'broadcast_official' || kind === 'broadcast_community') return 'broadcast';
	return 'book';
}

/** Add or remove one notification id from the selection. */
export function toggleNotificationSelection(
	ids: readonly string[],
	id: string,
	checked: boolean
): string[] {
	if (!checked) return ids.filter((selected) => selected !== id);
	return ids.includes(id) ? [...ids] : [...ids, id];
}

/** All ids of the current page (select all on page). */
export function allNotificationIds(items: readonly { id: string }[]): string[] {
	return items.map((item) => item.id);
}

/** Drop selected ids that are no longer in the visible list. */
export function visibleNotificationSelection(
	ids: readonly string[],
	items: readonly { id: string }[]
): string[] {
	const visibleIds = new Set(items.map((item) => item.id));
	return ids.filter((id) => visibleIds.has(id));
}

/** Whether every visible notification is selected (false for an empty list). */
export function areAllNotificationsSelected(
	ids: readonly string[],
	items: readonly { id: string }[]
): boolean {
	return items.length > 0 && items.every((item) => ids.includes(item.id));
}

/** Read the filter select value. */
export function notificationFilterFromValue(value: string): 'read' | 'unread' {
	return value === 'read' ? 'read' : 'unread';
}

/** Pill classes shared by the category and important-kind tabs. */
export function notificationTabClass(active: boolean, compact = false): string {
	return [
		'inline-flex items-center gap-1.5 rounded-full font-medium transition',
		compact ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-1.5 text-sm',
		active
			? 'bg-primary text-primary-foreground'
			: 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
	].join(' ');
}

/** Count badge classes shared by the category and important-kind tabs. */
export function notificationTabCountClass(compact = false): string {
	return compact ? 'text-[10px] font-semibold opacity-80' : 'text-[11px] font-semibold opacity-80';
}
