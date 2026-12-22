import { redirect } from '@sveltejs/kit';
import {
	getChapterNotificationsEnabled,
	listNotifications,
	type NotificationFilter
} from '$lib/server/notifications';
import type { ImportantNotificationKind, NotificationCategory } from '$lib/notifications/kinds';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) throw redirect(303, '/auth?from=' + encodeURIComponent('/notifications'));
	const filter: NotificationFilter = url.searchParams.get('filter') === 'read' ? 'read' : 'unread';
	const category: NotificationCategory =
		url.searchParams.get('category') === 'important' ? 'important' : 'updates';
	const importantKind: ImportantNotificationKind | undefined =
		category === 'important'
			? url.searchParams.get('kind') === 'system'
				? 'system'
				: 'payment'
			: undefined;
	const rawPage = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
	const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
	const [notificationsPage, notificationsEnabled] = await Promise.all([
		listNotifications(locals.user.id, { page, filter, category, importantKind }),
		getChapterNotificationsEnabled(locals.user.id)
	]);
	return { notificationsPage, notificationsEnabled };
};
