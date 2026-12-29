import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db';
import type { ServerLoadEvent } from '@sveltejs/kit';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { loadUserStreaks, recordUserVisitDay } from '$lib/server/streaks';
import { countUserMomentProposals } from '$lib/server/moment-proposals';
import { getUserLeaderboardStanding } from '$lib/server/subscriptions/reports';

export const load = async ({ locals }: ServerLoadEvent) => {
	if (!locals.user) {
		return {
			subscription: null,
			donorPrivacy: {
				showInDonorsList: true,
				anonymousInDonorsList: false,
				showDonationAmount: false
			},
			registeredAt: null,
			streaks: null,
			leaderboardStanding: null,
			momentProposalsCount: 0
		};
	}

	// Root layout and page loads can run in parallel: persist today's visit
	// before reading streaks so the profile reflects the current day immediately.
	await recordUserVisitDay(locals.user.id);

	const [subscription, [privacyRow], streaks, momentProposalsCount, leaderboardStanding] =
		await Promise.all([
			getSubscriptionSummary(locals.user.id),
			db
				.select({
					createdAt: user.createdAt,
					showInDonorsList: user.showInDonorsList,
					anonymousInDonorsList: user.anonymousInDonorsList,
					showDonationAmount: user.showDonationAmount
				})
				.from(user)
				.where(eq(user.id, locals.user.id))
				.limit(1),
			loadUserStreaks(locals.user.id),
			countUserMomentProposals(locals.user.id),
			getUserLeaderboardStanding(locals.user.id)
		]);

	return {
		subscription,
		registeredAt: privacyRow?.createdAt?.toISOString() ?? null,
		donorPrivacy: {
			showInDonorsList: privacyRow?.showInDonorsList ?? true,
			anonymousInDonorsList: privacyRow?.anonymousInDonorsList ?? false,
			showDonationAmount: privacyRow?.showDonationAmount ?? false
		},
		streaks,
		leaderboardStanding,
		momentProposalsCount
	};
};

export type ProfilePageLoadData = Awaited<ReturnType<typeof load>>;
