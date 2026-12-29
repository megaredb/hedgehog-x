import { fail, type Actions, type ServerLoadEvent } from '@sveltejs/kit';
import { requireFullAdmin } from '$lib/server/admin';
import {
	getSubscriptionPricePerDay,
	setSubscriptionPrice,
	PriceChangeError
} from '$lib/server/subscriptions/pricing';
import {
	AUTO_GRANT_MAX_DAYS,
	AUTO_GRANT_MIN_DAYS,
	getNewUserGrantSettings,
	saveNewUserGrantSettings
} from '$lib/server/subscriptions/new-user';
import { pluralDays } from '$lib/entities/subscription';

export const load = async ({ parent }: ServerLoadEvent) => {
	await parent();
	const [price, newUserGrant] = await Promise.all([
		getSubscriptionPricePerDay(),
		getNewUserGrantSettings()
	]);
	return { price, newUserGrant };
};

export const actions = {
	setPrice: async ({ request, locals }) => {
		const admin = requireFullAdmin(locals);
		const form = await request.formData();
		const newPrice = Number(form.get('newPrice') ?? 0);
		const scope = String(form.get('scope') ?? 'new') === 'all' ? 'all' : 'new';
		try {
			const result = await setSubscriptionPrice({
				newPrice,
				scope,
				adminUserId: admin.id
			});
			const scopeText = result.scope === 'all' ? 'с пересчётом остатка' : 'только для новых';
			return {
				success: true,
				message:
					'Цена дня: ' +
					result.oldPrice +
					' → ' +
					result.newPrice +
					' ₽ (' +
					scopeText +
					'). Пересчитано: ' +
					result.repricedCount +
					', уведомлено: ' +
					result.noticedCount +
					'.'
			};
		} catch (error) {
			if (error instanceof PriceChangeError) return fail(400, { error: error.message });
			throw error;
		}
	},

	setNewUserGrant: async ({ request, locals }) => {
		const admin = requireFullAdmin(locals);
		const form = await request.formData();
		const enabled = String(form.get('enabled') ?? '') === 'true';
		const days = Math.floor(Number(form.get('days') ?? 0));
		if (!Number.isFinite(days) || days < AUTO_GRANT_MIN_DAYS || days > AUTO_GRANT_MAX_DAYS) {
			return fail(400, {
				error:
					'Количество дней должно быть от ' + AUTO_GRANT_MIN_DAYS + ' до ' + AUTO_GRANT_MAX_DAYS
			});
		}
		const saved = await saveNewUserGrantSettings({
			enabled,
			days,
			adminUserId: admin.id
		});
		return {
			success: true,
			message: saved.enabled
				? 'Новым пользователям будет выдаваться ' + saved.days + ' ' + pluralDays(saved.days)
				: 'Автоматическая выдача подписки отключена',
			newUserGrant: saved
		};
	}
} satisfies Actions;

export type AdminSubscriptionsPageData = Awaited<ReturnType<typeof load>>;
export type AdminSubscriptionsActionData =
	import('@sveltejs/kit').AwaitedActions<typeof actions> | null;
