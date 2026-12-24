import {
	isPushConfigured,
	getVapidPublicKey,
	countPushSubscriptionsForUser
} from '$lib/server/push';
import { getNotificationPreferences } from '$lib/server/notifications';
import {
	hasLinkedTelegramAccount,
	isTelegramNotificationsConfigured
} from '$lib/server/telegram-notifications';
import type { ServerLoadEvent } from '@sveltejs/kit';

export const load = async ({ locals }: ServerLoadEvent) => {
	if (!locals.user) {
		return {
			notificationPreferences: null,
			pushPublicKey: null,
			pushConfigured: isPushConfigured(),
			pushSubscriptionCount: 0,
			telegramLinked: false,
			telegramConfigured: isTelegramNotificationsConfigured()
		};
	}
	const [notificationPreferences, pushSubscriptionCount, telegramLinked] = await Promise.all([
		getNotificationPreferences(locals.user.id),
		countPushSubscriptionsForUser(locals.user.id),
		hasLinkedTelegramAccount(locals.user.id)
	]);
	return {
		notificationPreferences,
		pushPublicKey: getVapidPublicKey(),
		pushConfigured: isPushConfigured(),
		pushSubscriptionCount,
		telegramLinked,
		telegramConfigured: isTelegramNotificationsConfigured()
	};
};

export type SettingsPageLoadData = Awaited<ReturnType<typeof load>>;
