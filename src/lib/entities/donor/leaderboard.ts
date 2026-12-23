import { resolveUserAvatarSrc } from '$lib/shared/lib/user-avatar';

export type DonorPeriod = 'all' | 'month';

export interface RawDonorAggregate {
	donorKey: string;
	userId: string | null;
	userName: string | null;
	userImage: string | null;
	userCustomAvatar?: string | null;
	userTelegramAvatar?: string | null;
	userDiscordAvatar?: string | null;
	showInDonorsList: boolean | null;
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
	isLifetime: boolean;
	/** Null when the donor has not opted in to showing their amount. */
	amountRub: number | null;
	donationsCount: number;
	lastDonationAt: string | null;
}

export interface PublicDonorLeaderboard {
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
		if (row.userId && row.showInDonorsList === false) {
			hiddenDonorsCount += 1;
			continue;
		}
		if (safeLimit !== null && visible.length >= safeLimit) continue;

		const isAnonymous = !row.userId || !row.userName?.trim();
		const canShowAmount = Boolean(row.userId && row.showDonationAmount === true);

		visible.push({
			rank: visible.length + 1,
			entryId: `donor-${visible.length + 1}-${row.userId ? row.userId.slice(0, 8) : 'anon'}`,
			userId: row.userId,
			displayName: isAnonymous ? 'Анонимный слушатель' : row.userName!.trim(),
			avatar: isAnonymous
				? null
				: resolveUserAvatarSrc({
						customAvatar: row.userCustomAvatar,
						image: row.userImage,
						telegramAvatar: row.userTelegramAvatar,
						discordAvatar: row.userDiscordAvatar
					}),
			isAnonymous,
			isLifetime: Boolean(!isAnonymous && row.isLifetime),
			amountRub: canShowAmount ? Math.round(row.totalRub) : null,
			donationsCount: Math.max(1, Math.floor(row.donationsCount)),
			lastDonationAt: row.lastDonationAt ? row.lastDonationAt.toISOString() : null
		});
	}

	return {
		period,
		donors: visible,
		totalDonorsCount: positive.length,
		hiddenDonorsCount
	};
}

export function formatRubAmount(amountRub: number): string {
	return `${Math.round(amountRub).toLocaleString('ru-RU')} ₽`;
}
