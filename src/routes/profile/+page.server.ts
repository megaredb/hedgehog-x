import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/auth.schema';
import type { PageServerLoad } from './$types';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { loadUserStreaks, recordUserVisitDay } from '$lib/server/streaks';
import { getUserMomentProposals } from '$lib/server/moment-proposals';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) {
		return {
			subscription: null,
			donorPrivacy: { showInDonorsList: true, showDonationAmount: false },
			registeredAt: null,
			streaks: null,
			momentProposals: []
		};
	}

	// Root layout and page loads can run in parallel: persist today's visit
	// before reading streaks so the profile reflects the current day immediately.
	await recordUserVisitDay(locals.user.id);

	const [subscription, [privacyRow], streaks, momentProposals] = await Promise.all([
		getSubscriptionSummary(locals.user.id),
		db
			.select({
				createdAt: user.createdAt,
				showInDonorsList: user.showInDonorsList,
				showDonationAmount: user.showDonationAmount
			})
			.from(user)
			.where(eq(user.id, locals.user.id))
			.limit(1),
		loadUserStreaks(locals.user.id),
		getUserMomentProposals(locals.user.id, 50)
	]);

	return {
		subscription,
		registeredAt: privacyRow?.createdAt?.toISOString() ?? null,
		donorPrivacy: {
			showInDonorsList: privacyRow?.showInDonorsList ?? true,
			showDonationAmount: privacyRow?.showDonationAmount ?? false
		},
		streaks,
		momentProposals
	};
};
