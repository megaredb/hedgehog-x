import { redirect } from '@sveltejs/kit';
import {
	getChapterNotificationsEnabled,
	listNotifications,
	type NotificationFilter
} from '$lib/server/notifications';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) throw redirect(303, '/auth?from=' + encodeURIComponent('/notifications'));
	const filter: NotificationFilter = url.searchParams.get('filter') === 'unread' ? 'unread' : 'all';
	const rawPage = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
	const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
	const [notificationsPage, notificationsEnabled] = await Promise.all([
		listNotifications(locals.user.id, { page, filter }),
		getChapterNotificationsEnabled(locals.user.id)
	]);
	return { notificationsPage, notificationsEnabled };
};
