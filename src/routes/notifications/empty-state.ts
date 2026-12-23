import type {
	ImportantNotificationKind,
	NotificationCategory
} from '$lib/entities/notification/kinds';

export interface NotificationEmptyCopy {
	title: string;
	description: string;
}

const READ_DESCRIPTIONS: Record<NotificationCategory, string> = {
	updates: 'Отметьте уведомление о новой главе прочитанным — оно появится здесь.',
	broadcasts: 'Прочитанные уведомления о трансляциях появятся здесь.',
	proposals: 'Прочитанные уведомления о ваших предложениях появятся здесь.',
	important: 'Прочитанные важные уведомления появятся здесь.'
};

/** Empty-state copy for the notifications list, tailored to the active category and read filter. */
export function notificationEmptyCopy(
	category: NotificationCategory | null | undefined,
	readFilter: boolean,
	importantKind?: ImportantNotificationKind | null
): NotificationEmptyCopy {
	const resolvedCategory = category ?? 'updates';
	if (readFilter) {
		return {
			title: 'Прочитанных уведомлений нет',
			description: READ_DESCRIPTIONS[resolvedCategory]
		};
	}

	switch (resolvedCategory) {
		case 'broadcasts':
			return {
				title: 'Новых уведомлений о трансляциях нет',
				description: 'Сообщим о запланированных и начавшихся эфирах, а также о новых записях.'
			};
		case 'proposals':
			return {
				title: 'Новых уведомлений о предложениях нет',
				description: 'Здесь появятся ответы на ваши предложения моментов и иллюстраций.'
			};
		case 'important':
			if (importantKind === 'payment') {
				return {
					title: 'Новых платёжных уведомлений нет',
					description: 'Здесь появятся сообщения о подписке, оплате и балансе.'
				};
			}
			if (importantKind === 'system') {
				return {
					title: 'Новых системных уведомлений нет',
					description: 'Здесь появятся важные сообщения сервиса об аккаунте.'
				};
			}
			return {
				title: 'Новых важных уведомлений нет',
				description: 'Здесь появятся сообщения о подписке, оплате и важные объявления.'
			};
		default:
			return {
				title: 'Новых уведомлений о главах нет',
				description: 'Когда в библиотеке появится новая глава, уведомление появится здесь.'
			};
	}
}
