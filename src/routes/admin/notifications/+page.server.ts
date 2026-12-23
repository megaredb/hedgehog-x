import { fail, type Actions } from '@sveltejs/kit';
import { requireFullAdmin } from '$lib/server/admin';
import { sanitizeHttpUrl } from '$lib/server/site-content';
import {
	deleteNotificationCampaign,
	getLatestChapterForUpdateExample,
	getNotificationAdminCounts,
	getNotificationAudienceCounts,
	listNotificationUserOptions,
	resolveNotificationAudience,
	listNotificationCampaigns,
	normalizeNotificationCampaignSort,
	sendImportantNotification,
	sendImportantNotificationExample,
	sendUpdateNotificationExample
} from '$lib/server/notifications';
import {
	IMPORTANT_NOTIFICATION_EXAMPLES,
	getImportantNotificationExample
} from '$lib/notifications/examples';
import { isImportantNotificationKind, isNotificationKind } from '$lib/notifications/kinds';
import { isNotificationAudience } from '$lib/notifications/audiences';
import {
	loadTelegramButtonSettings,
	saveTelegramButtonSettings
} from '$lib/server/telegram-buttons';
import { getTelegramMirrorOrigins } from '$lib/server/telegram-notifications';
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

type RecipientResolution = { ok: true; recipientIds: string[] } | { ok: false; error: string };

async function resolveAdminRecipients(
	form: FormData,
	adminId: string
): Promise<RecipientResolution> {
	const target = text(form, 'target');
	if (target === 'specific') {
		const userId = text(form, 'userId');
		if (!userId) return { ok: false, error: 'Выберите конкретного пользователя' };
		const users = await listNotificationUserOptions();
		if (!users.some((option) => option.id === userId)) {
			return { ok: false, error: 'Пользователь не найден' };
		}
		return { ok: true, recipientIds: [userId] };
	}
	if (!isNotificationAudience(target)) {
		return { ok: false, error: 'Выберите получателей уведомления' };
	}
	const recipientIds = await resolveNotificationAudience(target, adminId);
	if (recipientIds.length === 0) {
		return { ok: false, error: 'В выбранной аудитории нет пользователей' };
	}
	return { ok: true, recipientIds };
}

export const load: PageServerLoad = async ({ locals, url }) => {
	requireFullAdmin(locals);
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 120);
	const rawKind = url.searchParams.get('kind');
	const campaignKind = isNotificationKind(rawKind) ? rawKind : 'all';
	const campaignSort = normalizeNotificationCampaignSort(url.searchParams.get('sort'));
	const rawCampaignPage = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
	const [campaigns, counts, audienceCounts, latestChapter, users, telegramButtons] =
		await Promise.all([
			listNotificationCampaigns({
				q,
				kind: campaignKind,
				sort: campaignSort,
				page: Number.isFinite(rawCampaignPage) && rawCampaignPage > 0 ? rawCampaignPage : 1,
				pageSize: 15
			}),
			getNotificationAdminCounts(),
			getNotificationAudienceCounts(),
			getLatestChapterForUpdateExample(),
			listNotificationUserOptions(),
			loadTelegramButtonSettings()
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
		examples: IMPORTANT_NOTIFICATION_EXAMPLES,
		telegramButtons,
		telegramButtonOrigins: getTelegramMirrorOrigins()
	};
};

export const actions: Actions = {
	sendImportant: async ({ request, locals }) => {
		requireFullAdmin(locals);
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
		if (body.length > 2000) {
			return fail(400, { error: 'Текст уведомления не должен превышать 2000 символов' });
		}
		let href: string | null = null;
		if (rawHref) {
			href = validHref(rawHref);
			if (!href) return fail(400, { error: 'Ссылка должна быть внутренней или http(s)/tg' });
		}
		const resolved = await resolveAdminRecipients(form, locals.user!.id);
		if (!resolved.ok) return fail(400, { error: resolved.error });
		const recipientIds = resolved.recipientIds;
		const inserted = await sendImportantNotification({
			kind,
			title,
			body: body || null,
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
		requireFullAdmin(locals);
		const form = await request.formData();
		const key = text(form, 'exampleKey');
		if (key !== 'update' && !getImportantNotificationExample(key)) {
			return fail(400, { error: 'Пример не найден' });
		}
		const resolved = await resolveAdminRecipients(form, locals.user!.id);
		if (!resolved.ok) return fail(400, { error: resolved.error });
		const recipientIds = resolved.recipientIds;
		if (key === 'update') {
			const result = await sendUpdateNotificationExample(recipientIds);
			if (result.inserted === 0) {
				return fail(400, {
					error: result.chapterId
						? 'Нет получателей для примера «Обновления»'
						: 'Нет опубликованных глав для примера «Обновления»'
				});
			}
			return { success: true, message: `Отправлен пример «Обновления»: ${result.inserted}` };
		}
		const inserted = await sendImportantNotificationExample({ exampleKey: key, recipientIds });
		if (inserted === 0) return fail(400, { error: 'Нет получателей для этого примера' });
		return { success: true, message: `Отправлен пример: ${inserted}` };
	},

	saveTelegramButtons: async ({ request, locals }) => {
		requireFullAdmin(locals);
		const form = await request.formData();
		const raw = {
			primaryOpenEnabled: form.has('primaryOpenEnabled'),
			ruOpenEnabled: form.has('ruOpenEnabled'),
			primaryListenEnabled: form.has('primaryListenEnabled'),
			ruListenEnabled: form.has('ruListenEnabled'),
			primaryOpenText: text(form, 'primaryOpenText'),
			ruOpenText: text(form, 'ruOpenText'),
			primaryListenText: text(form, 'primaryListenText'),
			ruListenText: text(form, 'ruListenText')
		};
		try {
			const settings = await saveTelegramButtonSettings(raw);
			return { success: true, message: 'Настройки кнопок Telegram сохранены', settings };
		} catch (error) {
			return fail(400, {
				error: error instanceof Error ? error.message : 'Не удалось сохранить настройки кнопок'
			});
		}
	},

	deleteCampaign: async ({ request, locals }) => {
		requireFullAdmin(locals);
		const form = await request.formData();
		const dedupeKey = text(form, 'dedupeKey');
		if (!dedupeKey) return fail(400, { error: 'Не указана рассылка' });
		const result = await deleteNotificationCampaign(dedupeKey);
		if (result.deleted === 0) return fail(404, { error: 'Рассылка не найдена' });
		const telegram =
			result.telegramMessages > 0
				? ` Сообщений Telegram к удалению: ${result.telegramMessages} (best-effort).`
				: '';
		return { success: true, message: `Удалено уведомлений: ${result.deleted}.${telegram}` };
	}
};
