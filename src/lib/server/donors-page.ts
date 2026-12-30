import { error, type ServerLoadEvent } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db';
import { isAdminRole } from '$lib/server/admin';
import { loadFeatureSettings } from '$lib/server/site-settings';
import {
	getDonorLeaderboardWithListeningStats,
	getListeningLeaderboard,
	getStreakLeaderboard
} from '$lib/server/subscriptions/reports';
import { getSubscriptionSummaries } from '$lib/server/subscriptions/entitlement';
import { leaderboardPremiumIds, type DonorPeriod, type LeaderboardKind } from '$lib/entities/donor';

export const load = async ({ locals, url }: ServerLoadEvent) => {
	const features = await loadFeatureSettings();
	const isAdmin = isAdminRole(locals.user?.role);

	if (!features.donorsPageEnabled && !isAdmin) {
		throw error(404, 'Страница не найдена');
	}

	const period: DonorPeriod = url.searchParams.get('period') === 'month' ? 'month' : 'all';
	const requestedKind = url.searchParams.get('tab');
	const kind: LeaderboardKind =
		requestedKind === 'listening' || requestedKind === 'streaks' ? requestedKind : 'donations';
	const leaderboardLimit = features.donorsLeaderboardUnlimited
		? null
		: features.donorsLeaderboardLimit;

	const [leaderboard, privacyRows] = await Promise.all([
		kind === 'listening'
			? getListeningLeaderboard(leaderboardLimit, new Date(), period)
			: kind === 'streaks'
				? getStreakLeaderboard(leaderboardLimit, new Date(), period)
				: getDonorLeaderboardWithListeningStats(period, leaderboardLimit),
		locals.user
			? db
					.select({
						showInDonorsList: user.showInDonorsList,
						anonymousInDonorsList: user.anonymousInDonorsList,
						showDonationAmount: user.showDonationAmount
					})
					.from(user)
					.where(eq(user.id, locals.user.id))
					.limit(1)
			: Promise.resolve([])
	]);
	const donorIds = leaderboard.donors.flatMap((donor) =>
		donor.userId && !donor.isAnonymous ? [donor.userId] : []
	);
	const summaries = await getSubscriptionSummaries(donorIds);
	const { premiumUserIds, premiumLifetimeUserIds } = leaderboardPremiumIds(summaries, donorIds);

	return {
		donorsPageEnabled: features.donorsPageEnabled,
		isAdmin,
		period,
		kind,
		leaderboard,
		premiumUserIds,
		premiumLifetimeUserIds,
		leaderboardLimit,
		myPrivacy: privacyRows[0] ?? null
	};
};

export type DonorsPageData = Awaited<ReturnType<typeof load>>;
