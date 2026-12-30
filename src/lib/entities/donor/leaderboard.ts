import { resolveUserAvatarSrc } from '$lib/shared/lib/user-avatar';

export type DonorPeriod = 'all' | 'month';

export type LeaderboardKind = 'donations' | 'listening' | 'streaks';

/** Listening activity shown next to every leaderboard entry. */
export interface PublicListeningSummary {
	/** All-time listening time in seconds. */
	listeningSeconds: number;
	/** Current listening streak in Moscow calendar days. */
	listeningStreak: number;
	/** Longest listening streak in days. */
	maxListeningStreak: number;
}

export interface RawDonorAggregate {
	donorKey: string;
	userId: string | null;
	userName: string | null;
	userImage: string | null;
	userCustomAvatar?: string | null;
	userTelegramAvatar?: string | null;
	userDiscordAvatar?: string | null;
	showInDonorsList: boolean | null;
	anonymousInDonorsList?: boolean | null;
	showDonationAmount: boolean | null;
	isLifetime: boolean | null;
	totalRub: number;
	donationsCount: number;
	lastDonationAt: Date | null;
}

export interface PublicDonorEntry {
	rank: number;
	/** Opaque stable key for UI keying (never exposes raw donorKey UUID directly). */
	entryId: string;
	userId: string | null;
	displayName: string;
	avatar: string | null;
	isAnonymous: boolean;
	/** True when the listener explicitly chose the anonymous top mode. */
	isAnonymousInTops?: boolean;
	isLifetime: boolean;
	/** Null when the donor has not opted in to showing their amount. */
	amountRub: number | null;
	donationsCount: number;
	lastDonationAt: string | null;
	listeningSeconds: number;
	listeningStreak: number;
	maxListeningStreak: number;
}

export interface PublicDonorLeaderboard {
	kind: LeaderboardKind;
	period: DonorPeriod;
	donors: PublicDonorEntry[];
	totalDonorsCount: number;
	hiddenDonorsCount: number;
}

/**
 * Transforms raw donation_ledger aggregates into a privacy-respecting public leaderboard.
 * - Users with `showInDonorsList === false` are excluded from the public list.
 * - Amounts are shown ONLY when `userId != null && showDonationAmount === true`.
 * - Deleted users (`userId === null`) are anonymized with hidden amounts.
 * - Ranking order still reflects actual contribution totals without revealing hidden amounts.
 */
export function buildPublicDonorLeaderboard(
	rows: RawDonorAggregate[],
	period: DonorPeriod,
	/** null = no limit (bounded only by how many aggregates were loaded). */
	limit: number | null = 50
): PublicDonorLeaderboard {
	const safeLimit = limit == null ? null : Math.max(1, Math.min(2000, Math.floor(limit)));
	const positive = rows
		.filter((row) => Number(row.totalRub) > 0 && Number(row.donationsCount) > 0)
		.sort((a, b) => {
			if (b.totalRub !== a.totalRub) return b.totalRub - a.totalRub;
			if (b.donationsCount !== a.donationsCount) return b.donationsCount - a.donationsCount;
			const aTime = a.lastDonationAt?.getTime() ?? 0;
			const bTime = b.lastDonationAt?.getTime() ?? 0;
			return bTime - aTime;
		});

	let hiddenDonorsCount = 0;
	const visible: PublicDonorEntry[] = [];

	for (const row of positive) {
		const anonymousInTops = row.anonymousInDonorsList === true;
		if (row.userId && row.showInDonorsList === false && !anonymousInTops) {
			hiddenDonorsCount += 1;
			continue;
		}
		if (safeLimit !== null && visible.length >= safeLimit) continue;

		const isAnonymous = anonymousInTops || !row.userId || !row.userName?.trim();
		const canShowAmount = Boolean(
			!anonymousInTops && row.userId && row.showDonationAmount === true
		);

		visible.push({
			rank: visible.length + 1,
			entryId: `donor-${visible.length + 1}-${anonymousInTops ? 'anon' : row.userId ? row.userId.slice(0, 8) : 'anon'}`,
			userId: row.userId,
			displayName: anonymousInTops
				? 'Аноним'
				: isAnonymous
					? 'Анонимный слушатель'
					: row.userName!.trim(),
			avatar: isAnonymous
				? null
				: resolveUserAvatarSrc({
						customAvatar: row.userCustomAvatar,
						image: row.userImage,
						telegramAvatar: row.userTelegramAvatar,
						discordAvatar: row.userDiscordAvatar
					}),
			isAnonymous,
			isAnonymousInTops: anonymousInTops,
			isLifetime: Boolean(!isAnonymous && row.isLifetime),
			amountRub: canShowAmount ? Math.round(row.totalRub) : null,
			donationsCount: Math.max(1, Math.floor(row.donationsCount)),
			lastDonationAt: row.lastDonationAt ? row.lastDonationAt.toISOString() : null,
			listeningSeconds: 0,
			listeningStreak: 0,
			maxListeningStreak: 0
		});
	}

	return {
		kind: 'donations',
		period,
		donors: visible,
		totalDonorsCount: positive.length,
		hiddenDonorsCount
	};
}

export interface RawListeningLeaderboardRow {
	userId: string;
	userName: string | null;
	userImage: string | null;
	userCustomAvatar?: string | null;
	userTelegramAvatar?: string | null;
	userDiscordAvatar?: string | null;
	showInDonorsList: boolean | null;
	anonymousInDonorsList?: boolean | null;
	isLifetime: boolean | null;
	listeningSeconds: number;
	listeningStreak: number;
	maxListeningStreak: number;
}

/**
 * Builds a listening-time or listening-streak leaderboard.
 * The same privacy opt-out (`showInDonorsList === false`) hides users here.
 */
export function buildPublicListeningLeaderboard(
	rows: RawListeningLeaderboardRow[],
	kind: 'listening' | 'streaks',
	limit: number | null = 50
): PublicDonorLeaderboard {
	const safeLimit = limit == null ? null : Math.max(1, Math.min(2000, Math.floor(limit)));
	const positive = rows
		.filter((row) => {
			if (row.listeningSeconds <= 0) return false;
			return kind === 'listening' || row.listeningStreak > 0 || row.maxListeningStreak > 0;
		})
		.sort((a, b) => {
			if (kind === 'listening' && b.listeningSeconds !== a.listeningSeconds)
				return b.listeningSeconds - a.listeningSeconds;
			if (kind === 'streaks' && b.listeningStreak !== a.listeningStreak)
				return b.listeningStreak - a.listeningStreak;
			if (b.maxListeningStreak !== a.maxListeningStreak)
				return b.maxListeningStreak - a.maxListeningStreak;
			if (b.listeningSeconds !== a.listeningSeconds) return b.listeningSeconds - a.listeningSeconds;
			if (b.listeningStreak !== a.listeningStreak) return b.listeningStreak - a.listeningStreak;
			return a.userId.localeCompare(b.userId);
		});

	let hiddenDonorsCount = 0;
	const visible: PublicDonorEntry[] = [];

	for (const row of positive) {
		const anonymousInTops = row.anonymousInDonorsList === true;
		if (row.showInDonorsList === false && !anonymousInTops) {
			hiddenDonorsCount += 1;
			continue;
		}
		if (safeLimit !== null && visible.length >= safeLimit) continue;

		const displayName = anonymousInTops ? 'Аноним' : row.userName?.trim();
		visible.push({
			rank: visible.length + 1,
			entryId: `${kind}-${visible.length + 1}-${anonymousInTops ? 'anon' : row.userId.slice(0, 8)}`,
			userId: row.userId,
			displayName: displayName || 'Анонимный слушатель',
			avatar: anonymousInTops
				? null
				: resolveUserAvatarSrc({
						customAvatar: row.userCustomAvatar,
						image: row.userImage,
						telegramAvatar: row.userTelegramAvatar,
						discordAvatar: row.userDiscordAvatar
					}),
			isAnonymous: anonymousInTops || !displayName,
			isAnonymousInTops: anonymousInTops,
			isLifetime: Boolean(!anonymousInTops && row.isLifetime),
			amountRub: null,
			donationsCount: 0,
			lastDonationAt: null,
			listeningSeconds: Math.max(0, Math.floor(row.listeningSeconds)),
			listeningStreak: Math.max(0, Math.floor(row.listeningStreak)),
			maxListeningStreak: Math.max(0, Math.floor(row.maxListeningStreak))
		});
	}

	return {
		kind,
		period: 'all',
		donors: visible,
		totalDonorsCount: positive.length,
		hiddenDonorsCount
	};
}

export function formatRubAmount(amountRub: number): string {
	return `${Math.round(amountRub).toLocaleString('ru-RU')} ₽`;
}

/** Splits active leaderboard participants into ordinary and lifetime premium subsets. */
export function leaderboardPremiumIds(
	summaries: ReadonlyMap<string, { active: boolean; isLifetime: boolean }>,
	userIds: readonly string[]
): { premiumUserIds: string[]; premiumLifetimeUserIds: string[] } {
	const premiumUserIds: string[] = [];
	const premiumLifetimeUserIds: string[] = [];
	for (const id of userIds) {
		const summary = summaries.get(id);
		if (!summary?.active) continue;
		premiumUserIds.push(id);
		if (summary.isLifetime) premiumLifetimeUserIds.push(id);
	}
	return { premiumUserIds, premiumLifetimeUserIds };
}
