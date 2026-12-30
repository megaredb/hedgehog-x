import {
	NOTIFICATION_PREFERENCE_FIELD_KEYS,
	type NotificationPreferenceFieldKey
} from '$lib/shared/settings';
import type { NotificationPreferences } from '$lib/shared/types';

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
	chapterNotifications: true,
	paymentNotifications: true,
	subscriptionExpiryNotifications: true,
	systemNotifications: true,
	leaderboardNotifications: true,
	proposalNotifications: true,
	broadcastOfficialNotifications: true,
	broadcastCommunityNotifications: true,
	telegramNotifications: false,
	telegramQuiet: false
};

export function createNotificationPreferences(
	preferences: NotificationPreferences | null | undefined
): NotificationPreferences {
	return { ...DEFAULT_NOTIFICATION_PREFERENCES, ...(preferences ?? {}) };
}

/** Merge only boolean preference fields from the sync event payload. */
export function applyNotificationPreferencesSync(
	current: NotificationPreferences,
	detail: unknown
): NotificationPreferences {
	if (!detail || typeof detail !== 'object') return current;
	const patch = detail as Partial<Record<NotificationPreferenceFieldKey, unknown>>;
	let next: NotificationPreferences | null = null;
	for (const key of NOTIFICATION_PREFERENCE_FIELD_KEYS) {
		const value = patch[key];
		if (typeof value !== 'boolean') continue;
		next ??= { ...current };
		next[key] = value;
	}
	return next ?? current;
}

export interface PushAvailability {
	pushSupported: boolean;
	pushConfigured: boolean;
	pushPublicKey: string | null;
	permission: string;
}

export function resolvePushUnavailableMessage({
	pushSupported,
	pushConfigured,
	pushPublicKey,
	permission
}: PushAvailability): string | null {
	if (!pushSupported) {
		return 'Этот браузер не поддерживает push-уведомления. На iPhone установите сайт на экран «Домой».';
	}
	if (!pushConfigured || !pushPublicKey) return 'Push-уведомления пока не настроены на сервере.';
	if (permission === 'denied')
		return 'Уведомления запрещены в настройках браузера для этого сайта.';
	return null;
}

export interface PushStatusInput {
	checkingPush: boolean;
	pushUnavailableMessage: string | null;
	pushEnabledOnThisDevice: boolean;
	subscriptionCount: number;
}

export function resolvePushStatusText({
	checkingPush,
	pushUnavailableMessage,
	pushEnabledOnThisDevice,
	subscriptionCount
}: PushStatusInput): string {
	if (checkingPush) return 'Проверяем поддержку на этом устройстве…';
	if (pushUnavailableMessage) return pushUnavailableMessage;
	if (pushEnabledOnThisDevice) {
		return (
			'Push-уведомления включены на этом устройстве' +
			(subscriptionCount > 0 ? ' · устройств: ' + subscriptionCount : '') +
			'.'
		);
	}
	return 'Уведомления на это устройство, даже когда вкладка закрыта.';
}

export function pushSubscriptionErrorMessage(code: string): string {
	if (code === 'push-denied') {
		return 'Уведомления запрещены в настройках браузера для этого сайта.';
	}
	if (code === 'push-dismissed') return 'Разрешение на уведомления не выдано.';
	return 'Не удалось включить push-уведомления на этом устройстве.';
}

export function telegramStatusText(telegramLinked: boolean, telegramConfigured: boolean): string {
	if (!telegramLinked) {
		return 'Telegram не привязан. Войдите через Telegram, чтобы получать уведомления бота в личных сообщениях.';
	}
	if (!telegramConfigured) return 'Бот для уведомлений пока не настроен.';
	return 'Дублировать уведомления с сайта в личные сообщения бота. Если Telegram ещё не писал вам, отправьте боту /start.';
}

export type NotificationToggleTone = 'primary' | 'info' | 'rose' | 'violet' | 'warning' | 'muted';
export type NotificationToggleIcon =
	| 'bell'
	| 'clock'
	| 'hourglass'
	| 'radio'
	| 'users'
	| 'wallet'
	| 'settings'
	| 'volume-x'
	| 'smartphone'
	| 'trophy';

export interface NotificationToggleDescriptor {
	key: NotificationPreferenceFieldKey;
	id: string;
	label: string;
	description: string;
	ariaLabel: string;
	icon: NotificationToggleIcon;
	tone: NotificationToggleTone;
}

export interface NotificationPreferenceGroup {
	id: string;
	title: string;
	rows: readonly NotificationToggleDescriptor[];
}

export const NOTIFICATION_PREFERENCE_GROUPS = [
	{
		id: 'chapters',
		title: 'Новые главы',
		rows: [
			{
				key: 'chapterNotifications',
				id: 'settings-chapter-notifications',
				label: 'Уведомления о новых главах',
				description: 'Сообщать, когда в библиотеке появляется опубликованная глава.',
				ariaLabel: 'Уведомления о новых главах',
				icon: 'bell',
				tone: 'primary'
			}
		]
	},
	{
		id: 'events',
		title: 'События',
		rows: [
			{
				key: 'proposalNotifications',
				id: 'settings-proposal-notifications',
				label: 'Мои предложения',
				description: 'Когда предложенный вами таймкод принимают или отклоняют.',
				ariaLabel: 'Уведомления о моих предложениях',
				icon: 'clock',
				tone: 'primary'
			},
			{
				key: 'broadcastOfficialNotifications',
				id: 'settings-broadcast-official-notifications',
				label: 'Официальные трансляции',
				description: 'Старт официальных трансляций HEDGEHOG.INC.',
				ariaLabel: 'Уведомления об официальных трансляциях',
				icon: 'radio',
				tone: 'rose'
			},
			{
				key: 'broadcastCommunityNotifications',
				id: 'settings-broadcast-community-notifications',
				label: 'Трансляции сообщества',
				description: 'Старт трансляций, которые ведут пользователи сообщества.',
				ariaLabel: 'Уведомления о трансляциях сообщества',
				icon: 'users',
				tone: 'violet'
			},
			{
				key: 'leaderboardNotifications',
				id: 'settings-leaderboard-notifications',
				label: 'Изменения в топах',
				description:
					'Когда вы входите в первую десятку, меняете в ней место или покидаете её в публичных топах.',
				ariaLabel: 'Уведомления об изменении места в топах',
				icon: 'trophy',
				tone: 'primary'
			}
		]
	},
	{
		id: 'important',
		title: 'Важное',
		rows: [
			{
				key: 'paymentNotifications',
				id: 'settings-payment-notifications',
				label: 'Платежи',
				description: 'Продление подписки, списания и другие события подписки.',
				ariaLabel: 'Уведомления о платежах',
				icon: 'wallet',
				tone: 'warning'
			},
			{
				key: 'subscriptionExpiryNotifications',
				id: 'settings-subscription-expiry-notifications',
				label: 'Истечение подписки Premium',
				description: 'Напомним за 3 дня до окончания подписки и после её истечения.',
				ariaLabel: 'Уведомления об истечении подписки Premium',
				icon: 'hourglass',
				tone: 'warning'
			},
			{
				key: 'systemNotifications',
				id: 'settings-system-notifications',
				label: 'Системное',
				description: 'Обновления сервиса, важные сообщения и технические работы.',
				ariaLabel: 'Системные уведомления',
				icon: 'settings',
				tone: 'primary'
			}
		]
	}
] as const satisfies readonly NotificationPreferenceGroup[];
