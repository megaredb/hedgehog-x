import { fail, type Actions } from '@sveltejs/kit';
import { requireAdmin } from '$lib/server/admin';
import { sanitizeHttpUrl } from '$lib/server/site-content';
import {
	deleteNotificationCampaign,
	getLatestChapterForUpdateExample,
	getNotificationAdminCounts,
	getNotificationAudienceCounts,
	listNotificationUserOptions,
	resolveNotificationAudience,
	listNotificationCampaigns,
	sendImportantNotification,
	sendImportantNotificationExample,
	sendUpdateNotificationExample
} from '$lib/server/notifications';
import {
	IMPORTANT_NOTIFICATION_EXAMPLES,
	getImportantNotificationExample
} from '$lib/notifications/examples';
import { isImportantNotificationKind } from '$lib/notifications/kinds';
import { isNotificationAudience } from '$lib/notifications/audiences';
import type { PageServerLoad } from './$types';

function text(form: FormData, key: string): string {
	const value = form.get(key);
	return typeof value === 'string' ? value.trim() : '';
}

function validHref(raw: string): string | null {
	if (raw.length > 1024) return null;
	if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
	return sanitizeHttpUrl(raw, { allowTg: true }) || null;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	requireAdmin(locals);
	const [campaigns, counts, audienceCounts, latestChapter, users] = await Promise.all([
		listNotificationCampaigns(60),
		getNotificationAdminCounts(),
		getNotificationAudienceCounts(),
		getLatestChapterForUpdateExample(),
		listNotificationUserOptions()
	]);
	const requestedUserId = (url.searchParams.get('user') ?? '').trim();
	const selectedUser = requestedUserId
		? (users.find((option) => option.id === requestedUserId) ?? null)
		: null;
	return {
		campaigns,
		counts,
		audienceCounts,
		latestChapter,
		users,
		selectedUserId: selectedUser?.id ?? null,
		examples: IMPORTANT_NOTIFICATION_EXAMPLES
	};
};

export const actions: Actions = {
	sendImportant: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const kind = text(form, 'kind');
		const title = text(form, 'title');
		const body = text(form, 'body');
		const rawHref = text(form, 'href');
		if (!isImportantNotificationKind(kind)) {
			return fail(400, { error: 'Выберите тип: Платежи или Системное' });
		}
		if (!title || title.length > 255) {
			return fail(400, { error: 'Укажите заголовок уведомления до 255 символов' });
		}
		if (!body || body.length > 2000) {
			return fail(400, { error: 'Укажите текст уведомления до 2000 символов' });
		}
		let href: string | null = null;
		if (rawHref) {
			href = validHref(rawHref);
			if (!href) return fail(400, { error: 'Ссылка должна быть внутренней или http(s)/tg' });
		}
		const target = text(form, 'target');
		let recipientIds: string[];
		if (target === 'specific') {
			const userId = text(form, 'userId');
			if (!userId) return fail(400, { error: 'Выберите конкретного пользователя' });
			const users = await listNotificationUserOptions();
			if (!users.some((option) => option.id === userId)) {
				return fail(400, { error: 'Пользователь не найден' });
			}
			recipientIds = [userId];
		} else {
			if (!isNotificationAudience(target)) {
				return fail(400, { error: 'Выберите получателей уведомления' });
			}
			recipientIds = await resolveNotificationAudience(target, locals.user!.id);
		}
		if (recipientIds.length === 0) {
			return fail(400, { error: 'В выбранной аудитории нет пользователей' });
		}
		const inserted = await sendImportantNotification({
			kind,
			title,
			body,
			href,
			imageUrl: null,
			recipientIds
		});
		if (inserted === 0) {
			return fail(400, {
				error:
					'Нет получателей: в выбранной аудитории отключены эти уведомления или они уже отправлены'
			});
		}
		return { success: true, message: `Отправлено уведомлений: ${inserted}` };
	},

	sendExample: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const key = text(form, 'exampleKey');
		if (key === 'update') {
			const result = await sendUpdateNotificationExample();
			if (result.inserted === 0) {
				return { success: true, message: 'Пример «Обновления» уже был отправлен ранее' };
			}
			return { success: true, message: `Отправлен пример «Обновления»: ${result.inserted}` };
		}
		if (!getImportantNotificationExample(key)) return fail(400, { error: 'Пример не найден' });
		const inserted = await sendImportantNotificationExample({ exampleKey: key });
		if (inserted === 0) {
			return { success: true, message: 'Этот пример уже был отправлен ранее' };
		}
		return { success: true, message: `Отправлен пример: ${inserted}` };
	},

	deleteCampaign: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const dedupeKey = text(form, 'dedupeKey');
		if (!dedupeKey) return fail(400, { error: 'Не указана рассылка' });
		const deleted = await deleteNotificationCampaign(dedupeKey);
		if (deleted === 0) return fail(404, { error: 'Рассылка не найдена' });
		return { success: true, message: `Удалено уведомлений: ${deleted}` };
	}
};
