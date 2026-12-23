import { redirect } from '@sveltejs/kit';
import { listNotifications, type NotificationFilter } from '$lib/server/notifications';
import {
	isNotificationCategory,
	type ImportantNotificationKind,
	type NotificationCategory
} from '$lib/entities/notification/kinds';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) throw redirect(303, '/auth?from=' + encodeURIComponent('/notifications'));
	const filter: NotificationFilter = url.searchParams.get('filter') === 'read' ? 'read' : 'unread';
	const rawCategory = url.searchParams.get('category');
	const category: NotificationCategory = isNotificationCategory(rawCategory)
		? rawCategory
		: 'updates';
	const importantKind: ImportantNotificationKind | undefined =
		category === 'important'
			? url.searchParams.get('kind') === 'system'
				? 'system'
				: 'payment'
			: undefined;
	const rawPage = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
	const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
	const notificationsPage = await listNotifications(locals.user.id, {
		page,
		filter,
		category,
		importantKind
	});
	return { notificationsPage };
};
