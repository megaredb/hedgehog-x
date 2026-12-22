export type NotificationKind = 'new_chapter' | 'payment' | 'system';
export type ImportantNotificationKind = 'payment' | 'system';
export type NotificationCategory = 'updates' | 'important';

export const IMPORTANT_NOTIFICATION_KINDS = ['payment', 'system'] as const;

export function isImportantNotificationKind(value: unknown): value is ImportantNotificationKind {
	return value === 'payment' || value === 'system';
}

export function notificationCategory(kind: string): NotificationCategory {
	return kind === 'new_chapter' ? 'updates' : 'important';
}

export function notificationKindLabel(kind: string): string {
	if (kind === 'payment') return 'Платежи';
	if (kind === 'system') return 'Системное';
	if (kind === 'new_chapter') return 'Обновления';
	return 'Уведомление';
}
