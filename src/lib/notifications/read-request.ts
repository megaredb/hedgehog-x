export type NotificationReadRequest = { ids: string[] } | { all: true };

export type NotificationReadRequestResult =
	{ ok: true; request: NotificationReadRequest } | { ok: false; error: string };

const MAX_NOTIFICATION_IDS = 100;
const MAX_NOTIFICATION_ID_LENGTH = 36;

/**
 * Strict parser for POST /api/notifications/read. Marking everything requires an
 * explicit `{ all: true }`; a missing or empty selection must never widen to all
 * unread notifications.
 */
export function parseNotificationReadRequest(value: unknown): NotificationReadRequestResult {
	if (!value || typeof value !== 'object' || Array.isArray(value)) {
		return { ok: false, error: 'Ожидается JSON-объект' };
	}
	const row = value as Record<string, unknown>;
	if ('all' in row) {
		if (row.all !== true) return { ok: false, error: 'Поле all должно быть true' };
		if ('ids' in row) return { ok: false, error: 'Укажите либо ids, либо all' };
		return { ok: true, request: { all: true } };
	}
	if (!Array.isArray(row.ids)) return { ok: false, error: 'Укажите ids или all: true' };
	if (row.ids.length === 0) return { ok: false, error: 'Список уведомлений не должен быть пустым' };
	if (row.ids.length > MAX_NOTIFICATION_IDS) {
		return { ok: false, error: 'Список уведомлений должен содержать не больше 100 id' };
	}
	if (
		row.ids.some(
			(id) => typeof id !== 'string' || id.length === 0 || id.length > MAX_NOTIFICATION_ID_LENGTH
		)
	) {
		return { ok: false, error: 'Некорректный id уведомления' };
	}
	return { ok: true, request: { ids: [...new Set(row.ids as string[])] } };
}
