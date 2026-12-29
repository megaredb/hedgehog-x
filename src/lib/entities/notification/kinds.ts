export const NOTIFICATION_KINDS = [
	'new_chapter',
	'payment',
	'system',
	'proposal',
	'broadcast_official',
	'broadcast_community',
	'chat_mention'
] as const;
export type NotificationKind =
	| 'new_chapter'
	| 'payment'
	| 'system'
	| 'proposal'
	| 'broadcast_official'
	| 'broadcast_community'
	| 'chat_mention';
export type ImportantNotificationKind = 'payment' | 'system';
export type NotificationCategory = 'updates' | 'broadcasts' | 'proposals' | 'important';

export const IMPORTANT_NOTIFICATION_KINDS = ['payment', 'system'] as const;
export const BROADCAST_NOTIFICATION_KINDS = [
	'broadcast_official',
	'broadcast_community',
	'chat_mention'
] as const;
export const PROPOSAL_NOTIFICATION_KIND = 'proposal' as const;
export const NOTIFICATION_CATEGORIES = ['updates', 'broadcasts', 'proposals', 'important'] as const;

export function isNotificationKind(value: unknown): value is NotificationKind {
	return typeof value === 'string' && (NOTIFICATION_KINDS as readonly string[]).includes(value);
}

export function isImportantNotificationKind(value: unknown): value is ImportantNotificationKind {
	return value === 'payment' || value === 'system';
}

export function isNotificationCategory(value: unknown): value is NotificationCategory {
	return (
		value === 'updates' || value === 'broadcasts' || value === 'proposals' || value === 'important'
	);
}

export function notificationCategory(kind: string): NotificationCategory {
	if (kind === 'new_chapter') return 'updates';
	if (kind === 'proposal') return 'proposals';
	if (kind === 'broadcast_official' || kind === 'broadcast_community' || kind === 'chat_mention')
		return 'broadcasts';
	return 'important';
}

export function notificationKindLabel(kind: string): string {
	if (kind === 'payment') return 'Платежи';
	if (kind === 'system') return 'Системное';
	if (kind === 'new_chapter') return 'Обновления';
	if (kind === 'proposal') return 'Мои предложения';
	if (kind === 'broadcast_official') return 'Официальные трансляции';
	if (kind === 'broadcast_community') return 'Трансляции сообщества';
	if (kind === 'chat_mention') return 'Упоминания в чате';
	return 'Уведомление';
}
