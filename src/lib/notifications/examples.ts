import type { ImportantNotificationKind } from './kinds';

export interface ImportantNotificationExample {
	key: string;
	kind: ImportantNotificationKind;
	title: string;
	body: string;
	href: string;
}

export const IMPORTANT_NOTIFICATION_EXAMPLES: ImportantNotificationExample[] = [
	{
		key: 'payment-premium-renewed',
		kind: 'payment',
		title: 'Премиум подписка успешно продлена до 31.01.2027!',
		body: 'Оплата получена. Premium активен — приятного прослушивания аудиокниг.',
		href: '/subscription'
	},
	{
		key: 'payment-renewal-tomorrow',
		kind: 'payment',
		title: 'Завтра ваша премиум подписка будет продлена.',
		body: 'Проверьте баланс, чтобы продление прошло без перерывов.',
		href: '/subscription'
	},
	{
		key: 'system-welcome',
		kind: 'system',
		title: 'Добро пожаловать в HEDGEHOG.INC!',
		body: 'Аудиокниги, трансляции и сообщество теперь собираются в одном месте.',
		href: '/'
	},
	{
		key: 'system-maintenance',
		kind: 'system',
		title: 'Плановое обновление сервиса',
		body: 'Сегодня с 03:00 до 03:30 по Москве возможны кратковременные перерывы в работе сайта.',
		href: '/'
	}
];

export function getImportantNotificationExample(key: string): ImportantNotificationExample | null {
	return IMPORTANT_NOTIFICATION_EXAMPLES.find((example) => example.key === key) ?? null;
}
