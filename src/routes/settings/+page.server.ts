import {
	isPushConfigured,
	getVapidPublicKey,
	countPushSubscriptionsForUser
} from '$lib/server/push';
import { getNotificationPreferences } from '$lib/server/notifications';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) {
		return {
			notificationPreferences: null,
			pushPublicKey: null,
			pushConfigured: isPushConfigured(),
			pushSubscriptionCount: 0
		};
	}
	const [notificationPreferences, pushSubscriptionCount] = await Promise.all([
		getNotificationPreferences(locals.user.id),
		countPushSubscriptionsForUser(locals.user.id)
	]);
	return {
		notificationPreferences,
		pushPublicKey: getVapidPublicKey(),
		pushConfigured: isPushConfigured(),
		pushSubscriptionCount
	};
};
