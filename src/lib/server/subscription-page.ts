import { fail, type Actions, type ServerLoadEvent } from '@sveltejs/kit';
import {
	getLastSubscriptionExpiry,
	getSubscriptionSummary,
	listSubscriptionEvents,
	listUserDonations
} from '$lib/server/subscriptions/entitlement';
import {
	getDiscordIdentityForUser,
	getTelegramIdentityForUser,
	checkAllSubscriptionSources
} from '$lib/server/subscriptions/sources';
import { publicSubscriptionConfig } from '$lib/server/subscriptions/config';
import { getBalanceRub, processBalanceBilling } from '$lib/server/subscriptions/balance-billing';
import { getUserDonationSummary } from '$lib/server/subscriptions/reports';
import {
	dismissPriceNotice,
	getActivePriceNotices,
	getSubscriptionPricePerDay
} from '$lib/server/subscriptions/pricing';
import { summarizeSubscription } from '$lib/entities/subscription';
import { loadSitePage } from '$lib/server/site-content';

const lastChecks = new Map<string, number>();
const CHECK_COOLDOWN_MS = 20_000;
const CLEANUP_INTERVAL_MS = 60_000;
let lastCleanupAt = 0;

function pruneLastChecks(now: number) {
	if (now - lastCleanupAt < CLEANUP_INTERVAL_MS && lastChecks.size < 1000) return;
	lastCleanupAt = now;
	for (const [key, timestamp] of lastChecks) {
		if (now - timestamp >= CHECK_COOLDOWN_MS) {
			lastChecks.delete(key);
		}
	}
}

export const load = async ({ locals }: ServerLoadEvent) => {
	const baseConfig = publicSubscriptionConfig();
	const supportPage = await loadSitePage('support');
	const boostyBlogUrl = supportPage.data.support?.boostyUrl?.trim() || baseConfig.boostyBlogUrl;
	const config = {
		...baseConfig,
		boostyBlogUrl,
		boostyBlogName: boostyBlogUrl.split('/').filter(Boolean).pop() ?? baseConfig.boostyBlogName
	};
	if (!locals.user) {
		return {
			isGuest: true,
			summary: summarizeSubscription({}),
			events: [],
			telegram: null,
			discord: null,
			donations: { totalRub: 0, donationsCount: 0, lastDonationAt: null },
			lastExpiresAt: null,
			balanceRub: 0,
			priceNotices: [],
			config,
			price: await getSubscriptionPricePerDay(),
			userName: ''
		};
	}

	const balanceRub = await getBalanceRub(locals.user.id);
	const [
		summary,
		events,
		telegram,
		discord,
		donations,
		notices,
		price,
		donationRows,
		lastExpiresAt
	] = await Promise.all([
		getSubscriptionSummary(locals.user.id),
		listSubscriptionEvents(locals.user.id, 100),
		getTelegramIdentityForUser(locals.user.id),
		getDiscordIdentityForUser(locals.user.id),
		getUserDonationSummary(locals.user.id),
		getActivePriceNotices(locals.user.id),
		getSubscriptionPricePerDay(),
		listUserDonations(locals.user.id, 200),
		getLastSubscriptionExpiry(locals.user.id)
	]);

	const donationEvents = donationRows.map((donation) => ({
		id: `donation-${donation.id}`,
		type: 'donation' as const,
		source: donation.source,
		days: null,
		amountRub: donation.amountRub,
		pricePerDay: null,
		beforeExpiresAt: null,
		afterExpiresAt: null,
		beforeLifetime: null,
		afterLifetime: null,
		provider: null,
		externalId: null,
		note: donation.note,
		createdAt: donation.createdAt
	}));
	const mergedEvents = [
		...events.filter((event) => event.type !== 'donation'),
		...donationEvents
	].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

	return {
		isGuest: false,
		summary,
		lastExpiresAt,
		balanceRub,
		events: mergedEvents,
		telegram,
		discord,
		donations,
		priceNotices: notices,
		config,
		price,
		userName: locals.user.name ?? ''
	};
};

export const actions = {
	// Balance-to-days billing is a side effect, so it must not run from the GET load
	// (hover preloads and link prefetches would bill too). The page fires this action
	// after opening; it is idempotent — an already-paid period or empty balance is a no-op.
	processBalance: async ({ locals }) => {
		if (!locals.user) return fail(401, { error: 'Требуется авторизация' });
		await processBalanceBilling(locals.user.id);
		return { balanceBilled: true };
	},
	check: async ({ locals }) => {
		if (!locals.user) return fail(401, { error: 'Требуется авторизация' });
		const now = Date.now();
		pruneLastChecks(now);
		const previous = lastChecks.get(locals.user.id) ?? 0;
		if (now - previous < CHECK_COOLDOWN_MS) {
			return fail(429, {
				error: 'Проверка уже выполнялась недавно. Попробуйте через несколько секунд.'
			});
		}
		lastChecks.set(locals.user.id, now);
		const result = await checkAllSubscriptionSources(locals.user.id);
		const sourceResults = [result.telegram, result.discord];
		const hasWarnings = sourceResults.some((source) =>
			['not_configured', 'error', 'reauth'].includes(source.status)
		);
		const messages = sourceResults.map((source) => source.message).filter(Boolean);
		const details = messages.length ? messages.join(' · ') : 'Источники проверены';
		return {
			success: true,
			warning: hasWarnings,
			message: hasWarnings ? `Не всё проверено: ${details}` : details
		};
	},
	dismissNotice: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'Требуется авторизация' });
		const form = await request.formData();
		const noticeId = String(form.get('noticeId') ?? '').trim();
		if (!noticeId) return fail(400, { error: 'Некорректное уведомление' });
		const dismissed = await dismissPriceNotice(locals.user.id, noticeId);
		if (!dismissed) return fail(404, { error: 'Уведомление не найдено' });
		return { success: true, message: 'Уведомление закрыто' };
	}
} satisfies Actions;

export type SubscriptionPageData = Awaited<ReturnType<typeof load>>;
export type SubscriptionActionData = import('@sveltejs/kit').AwaitedActions<typeof actions> | null;
