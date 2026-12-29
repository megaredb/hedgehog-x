export type NotificationAudience = 'all' | 'premium' | 'lifetime' | 'none' | 'self';

export const NOTIFICATION_AUDIENCES: readonly NotificationAudience[] = [
	'all',
	'premium',
	'lifetime',
	'none',
	'self'
] as const;

export function isNotificationAudience(value: unknown): value is NotificationAudience {
	return (
		value === 'all' ||
		value === 'premium' ||
		value === 'lifetime' ||
		value === 'none' ||
		value === 'self'
	);
}

export function notificationAudienceLabel(audience: NotificationAudience): string {
	switch (audience) {
		case 'premium':
			return 'С подпиской Premium';
		case 'lifetime':
			return 'С бессрочной подпиской';
		case 'none':
			return 'Без подписки';
		case 'self':
			return 'Только мне';
		default:
			return 'Всем пользователям';
	}
}
