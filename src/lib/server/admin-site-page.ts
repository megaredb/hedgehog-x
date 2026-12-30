import { fail, type Actions, type ServerLoadEvent } from '@sveltejs/kit';
import { formText as text } from '$lib/shared/lib/form';
import { asc, eq, inArray, max } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { sitePages, translators } from '$lib/server/db';
import { user } from '$lib/server/db';
import type { SiteSocialLink } from '$lib/shared/types';
import { requireAdmin } from '$lib/server/admin';
import {
	loadFeatureSettings,
	normalizeBroadcastWhatsAvailableItems,
	normalizeDonorsLimit,
	saveFeatureSettings
} from '$lib/server/site-settings';
import {
	loadGuideSettings,
	normalizeGuideSettings,
	saveGuideSettings
} from '$lib/server/guide-settings';
import { loadAdSettings, saveAdSettings } from '$lib/server/ads';
import {
	isSitePageKey,
	loadSitePage,
	loadSitePages,
	loadTranslators,
	normalizeSitePageData,
	normalizeSocialLinks,
	sanitizeHttpUrl
} from '$lib/server/site-content';

export const load = async ({ parent }: ServerLoadEvent) => {
	await parent();
	const [pages, translatorRows, featureSettings, adSettings, guideSettings] = await Promise.all([
		loadSitePages(),
		loadTranslators(),
		loadFeatureSettings(true),
		loadAdSettings(true),
		loadGuideSettings(true)
	]);
	return {
		pages,
		translators: translatorRows,
		featureSettings,
		adSettings,
		guideSettings
	};
};

function linksFromForm(form: FormData): SiteSocialLink[] {
	try {
		return normalizeSocialLinks(JSON.parse(String(form.get('links') ?? '[]')));
	} catch {
		return [];
	}
}

async function validUserId(value: string): Promise<boolean> {
	if (!value) return true;
	const [row] = await db.select({ id: user.id }).from(user).where(eq(user.id, value)).limit(1);
	return Boolean(row);
}

export const actions: Actions = {
	saveGuideSettings: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		let parsed: unknown;
		try {
			parsed = JSON.parse(String(form.get('steps') ?? '[]'));
		} catch {
			return fail(400, { error: 'Некорректные данные шагов гайда' });
		}
		if (!Array.isArray(parsed)) {
			return fail(400, { error: 'Некорректные данные шагов гайда' });
		}
		const normalized = normalizeGuideSettings({
			version: Number(form.get('guideVersion')),
			steps: parsed
		});
		if (!normalized.steps.some((step) => step.enabled)) {
			return fail(400, { error: 'Оставьте хотя бы один включённый шаг' });
		}
		await saveGuideSettings(normalized);
		return { success: true, message: 'Настройки гайда сохранены' };
	},
	saveFeedbackSettings: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const rawFeedbackUrl = text(form, 'feedbackUrl', 1024);
		const feedbackUrl = rawFeedbackUrl ? sanitizeHttpUrl(rawFeedbackUrl, { allowTg: true }) : '';
		if (rawFeedbackUrl && !feedbackUrl) {
			return fail(400, {
				error: 'Адрес обратной связи должен использовать протокол http, https или tg'
			});
		}
		const about = await loadSitePage('about');
		const data = { ...about.data, feedbackUrl };
		await db
			.insert(sitePages)
			.values({
				key: 'about',
				title: about.title,
				intro: about.intro,
				content: about.content,
				data
			})
			.onConflictDoUpdate({ target: sitePages.key, set: { data, updatedAt: new Date() } });
		return { success: true, message: 'Настройки обратной связи сохранены' };
	},
	saveFeatureSettings: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const current = await loadFeatureSettings(true);
		// Each control posts only its own fields, so missing keys keep the stored value.
		const donorsPageEnabled = form.has('donorsPageEnabled')
			? String(form.get('donorsPageEnabled')) !== 'false'
			: current.donorsPageEnabled;
		const donorsLeaderboardUnlimited = form.has('donorsLeaderboardUnlimited')
			? form.get('donorsLeaderboardUnlimited') === 'true'
			: current.donorsLeaderboardUnlimited;
		const donorsLeaderboardLimit = form.has('donorsLeaderboardLimit')
			? normalizeDonorsLimit(form.get('donorsLeaderboardLimit'))
			: current.donorsLeaderboardLimit;
		const offlineWarmAll = form.has('offlineWarmAll')
			? form.get('offlineWarmAll') === 'true'
			: current.offlineWarmAll;
		const timecodeSubmissionsEnabled = form.has('timecodeSubmissionsEnabled')
			? form.get('timecodeSubmissionsEnabled') === 'true'
			: current.timecodeSubmissionsEnabled;
		const timecodeSubmissionsAccessMode = form.has('timecodeSubmissionsAccessMode')
			? form.get('timecodeSubmissionsAccessMode') === 'whitelist'
				? 'whitelist'
				: 'all'
			: current.timecodeSubmissionsAccessMode;
		const hideChapterNavButtons = form.has('hideChapterNavButtons')
			? form.get('hideChapterNavButtons') === 'true'
			: current.hideChapterNavButtons;
		const snowfallEnabled = form.has('snowfallEnabled')
			? form.get('snowfallEnabled') === 'true'
			: current.snowfallEnabled;
		const broadcastWhatsAvailableItems = form.has('broadcastWhatsAvailableItems')
			? normalizeBroadcastWhatsAvailableItems(
					String(form.get('broadcastWhatsAvailableItems') ?? '').split(/\r?\n/)
				)
			: current.broadcastWhatsAvailableItems;
		await saveFeatureSettings({
			...current,
			donorsPageEnabled,
			donorsLeaderboardUnlimited,
			donorsLeaderboardLimit,
			offlineWarmAll,
			timecodeSubmissionsEnabled,
			timecodeSubmissionsAccessMode,
			hideChapterNavButtons,
			snowfallEnabled,
			broadcastWhatsAvailableItems
		});
		const message = form.has('snowfallEnabled')
			? snowfallEnabled
				? 'Зимние снежинки включены для всех посетителей'
				: 'Зимние снежинки выключены'
			: form.has('broadcastWhatsAvailableItems')
				? 'Список «Что будет доступно в эфире» сохранён'
				: form.has('hideChapterNavButtons')
					? hideChapterNavButtons
						? 'Кнопки перехода между главами скрыты в плеере'
						: 'Кнопки перехода между главами показаны в плеере'
					: form.has('offlineWarmAll')
						? offlineWarmAll
							? 'Офлайн-прогрев включён для всех посетителей'
							: 'Офлайн-прогрев только в установленном PWA'
						: form.has('timecodeSubmissionsEnabled') || form.has('timecodeSubmissionsAccessMode')
							? 'Настройки приёма таймкодов сохранены'
							: donorsPageEnabled
								? donorsLeaderboardUnlimited
									? 'Топ донатеров включён без ограничения числа мест'
									: `Топ донатеров включён, показываем ${donorsLeaderboardLimit} мест`
								: 'Страница топа донатеров скрыта от пользователей';
		return { success: true, message };
	},
	saveAdSettings: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		let parsed: unknown;
		try {
			parsed = JSON.parse(String(form.get('ads') ?? '{}'));
		} catch {
			return fail(400, { error: 'Некорректные настройки рекламы' });
		}
		try {
			await saveAdSettings(parsed);
		} catch {
			return fail(500, { error: 'Не удалось сохранить настройки рекламы' });
		}
		return { success: true, message: 'Настройки рекламы сохранены' };
	},
	savePage: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const key = text(form, 'key', 32);
		if (!isSitePageKey(key)) return fail(400, { error: 'Неизвестная страница' });

		const title = text(form, 'title', 255);
		if (!title) return fail(400, { error: 'Укажите заголовок страницы' });
		const intro = text(form, 'intro', 4000);
		const content = text(form, 'content', 12000);
		let rawData: unknown;
		try {
			rawData = JSON.parse(String(form.get('data') ?? '{}'));
		} catch {
			return fail(400, { error: 'Некорректные данные страницы' });
		}
		const data = normalizeSitePageData(key, rawData);
		if (key === 'about') {
			const userIds = [
				...(data.developers ?? []).map((developer) => developer.userId).filter(Boolean)
			];
			if (userIds.length) {
				const found = await db
					.select({ id: user.id })
					.from(user)
					.where(inArray(user.id, [...new Set(userIds)]));
				const foundIds = new Set(found.map((row) => row.id));
				const missing = userIds.find((id) => !foundIds.has(id));
				if (missing) return fail(400, { error: `Пользователь с ID ${missing} не найден` });
			}
		}

		await db
			.insert(sitePages)
			.values({ key, title, intro, content, data })
			.onConflictDoUpdate({
				target: sitePages.key,
				set: { title, intro, content, data, updatedAt: new Date() }
			});

		return { success: true, message: 'Страница сохранена' };
	},

	addTranslator: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const name = text(form, 'name', 255);
		if (!name) return fail(400, { error: 'Укажите имя переводчика' });

		const [row] = await db.select({ value: max(translators.sortOrder) }).from(translators);
		const sortOrder = Number(row?.value ?? 0) + 1;

		const links = linksFromForm(form);
		const enabled = String(form.get('enabled') ?? 'true') !== 'false';
		const userId = text(form, 'userId', 255);
		if (!(await validUserId(userId)))
			return fail(400, { error: 'Пользователь с таким ID не найден' });
		await db.insert(translators).values({
			name,
			userId: userId || null,
			role: text(form, 'role', 120) || null,
			description: text(form, 'description', 2000) || null,
			url: links[0]?.url || null,
			links,
			enabled,
			sortOrder
		});

		return { success: true, message: 'Переводчик добавлен' };
	},

	updateTranslator: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = text(form, 'id', 36);
		const name = text(form, 'name', 255);
		if (!id || !name) return fail(400, { error: 'Укажите имя переводчика' });

		const links = linksFromForm(form);
		const enabled = String(form.get('enabled') ?? 'true') !== 'false';
		const userId = text(form, 'userId', 255);
		if (!(await validUserId(userId)))
			return fail(400, { error: 'Пользователь с таким ID не найден' });
		await db
			.update(translators)
			.set({
				name,
				userId: userId || null,
				role: text(form, 'role', 120) || null,
				description: text(form, 'description', 2000) || null,
				url: links[0]?.url || null,
				links,
				enabled,
				updatedAt: new Date()
			})
			.where(eq(translators.id, id));

		return { success: true, message: 'Переводчик обновлён' };
	},

	deleteTranslator: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = text(form, 'id', 36);
		if (!id) return fail(400, { error: 'Не найден переводчик' });
		await db.delete(translators).where(eq(translators.id, id));
		return { success: true, message: 'Переводчик удалён' };
	},

	reorderTranslators: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		let parsed: unknown;
		try {
			parsed = JSON.parse(String(form.get('order') ?? '[]'));
		} catch {
			return fail(400, { error: 'Некорректный порядок переводчиков' });
		}
		if (!Array.isArray(parsed)) {
			return fail(400, { error: 'Некорректный порядок переводчиков' });
		}
		const rows = await db
			.select({ id: translators.id })
			.from(translators)
			.orderBy(asc(translators.sortOrder), asc(translators.createdAt));
		const existingIds = rows.map((row) => row.id);
		const existingSet = new Set(existingIds);
		const ordered = parsed
			.slice(0, 1000)
			.map((value) => String(value))
			.filter((id, index, list) => existingSet.has(id) && list.indexOf(id) === index);
		const orderedSet = new Set(ordered);
		const finalOrder = [...ordered, ...existingIds.filter((id) => !orderedSet.has(id))];
		if (finalOrder.length > 0) {
			await db.transaction(async (tx) => {
				for (const [sortOrder, id] of finalOrder.entries()) {
					await tx.update(translators).set({ sortOrder }).where(eq(translators.id, id));
				}
			});
		}
		return { success: true, message: 'Порядок переводчиков сохранён' };
	}
};

export type AdminSitePageData = Awaited<ReturnType<typeof load>>;
