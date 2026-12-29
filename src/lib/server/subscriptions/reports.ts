import {
	and,
	count,
	desc,
	eq,
	gt,
	gte,
	inArray,
	isNotNull,
	isNull,
	max,
	or,
	sql,
	sum
} from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	dailyListeningStats,
	donationLedger,
	subscriptionSources,
	subscriptions
} from '$lib/server/db';
import { user } from '$lib/server/db';
import {
	buildPublicDonorLeaderboard,
	buildPublicListeningLeaderboard,
	type DonorPeriod,
	type PublicDonorLeaderboard,
	type PublicListeningSummary
} from '$lib/entities/donor';
import { loadListeningStreaksForUsers } from '$lib/server/streaks';
import { moscowDateKey } from '$lib/entities/listening';

export interface DonationSummary {
	totalRub: number;
	donationsCount: number;
	lastDonationAt: Date | null;
}

export interface RevenueSummary {
	totalRub: number;
	donationsCount: number;
	donors: number;
	lastDonationAt: Date | null;
	last30Rub: number;
	last30Count: number;
	recent: Array<{
		id: string;
		userId: string | null;
		userName: string | null;
		donorKey: string;
		source: string;
		amountRub: number;
		pricePerDay: number | null;
		days: number | null;
		note: string | null;
		createdAt: Date;
	}>;
}

function toDate(value: Date | string | null | undefined): Date | null {
	if (!value) return null;
	const date = value instanceof Date ? value : new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

export async function getDonationSummaries(
	userIds: string[]
): Promise<Map<string, DonationSummary>> {
	const ids = Array.from(new Set(userIds.filter(Boolean)));
	const result = new Map<string, DonationSummary>();
	if (ids.length === 0) return result;

	const rows = await db
		.select({
			userId: donationLedger.userId,
			total: sum(donationLedger.amountRub),
			donationsCount: count(),
			lastDonationAt: max(donationLedger.createdAt)
		})
		.from(donationLedger)
		.where(inArray(donationLedger.userId, ids))
		.groupBy(donationLedger.userId);

	for (const row of rows) {
		if (!row.userId) continue;
		result.set(row.userId, {
			totalRub: Number(row.total) || 0,
			donationsCount: Number(row.donationsCount) || 0,
			lastDonationAt: toDate(row.lastDonationAt)
		});
	}
	return result;
}

export async function getUserDonationSummary(userId: string): Promise<DonationSummary> {
	return (
		(await getDonationSummaries([userId])).get(userId) ?? {
			totalRub: 0,
			donationsCount: 0,
			lastDonationAt: null
		}
	);
}

export async function getRevenueSummary(now = new Date()): Promise<RevenueSummary> {
	const since = new Date(now.getTime() - 30 * 86400000);
	const [totals] = await db
		.select({
			total: sum(donationLedger.amountRub),
			donationsCount: count(),
			donors: count(sql`DISTINCT ${donationLedger.donorKey}`),
			lastDonationAt: max(donationLedger.createdAt)
		})
		.from(donationLedger);

	const [last30] = await db
		.select({
			total: sum(donationLedger.amountRub),
			donationsCount: count()
		})
		.from(donationLedger)
		.where(gte(donationLedger.createdAt, since));

	const recentRows = await db
		.select({
			id: donationLedger.id,
			userId: donationLedger.userId,
			userName: user.name,
			donorKey: donationLedger.donorKey,
			source: donationLedger.source,
			amountRub: donationLedger.amountRub,
			pricePerDay: donationLedger.pricePerDay,
			note: donationLedger.note,
			createdAt: donationLedger.createdAt
		})
		.from(donationLedger)
		.leftJoin(user, eq(donationLedger.userId, user.id))
		.orderBy(desc(donationLedger.createdAt))
		.limit(100);

	return {
		totalRub: Number(totals?.total) || 0,
		donationsCount: Number(totals?.donationsCount) || 0,
		donors: Number(totals?.donors) || 0,
		lastDonationAt: toDate(totals?.lastDonationAt),
		last30Rub: Number(last30?.total) || 0,
		last30Count: Number(last30?.donationsCount) || 0,
		recent: recentRows.map((row) => ({
			...row,
			amountRub: Number(row.amountRub) || 0,
			pricePerDay: row.pricePerDay == null ? null : Number(row.pricePerDay),
			days: null,
			createdAt: toDate(row.createdAt) ?? now
		}))
	};
}

/** Active effective subscribers: lifetime/manual or any active Telegram/Discord source. */
export async function getActiveSubscriberIds(
	now = new Date(),
	executor: Pick<typeof db, 'select'> = db
): Promise<string[]> {
	const [subscriptionRows, sourceRows] = await Promise.all([
		executor
			.select({ userId: subscriptions.userId })
			.from(subscriptions)
			.where(
				and(
					isNull(subscriptions.blockedAt),
					isNull(subscriptions.revokedAt),
					or(eq(subscriptions.isLifetime, true), gt(subscriptions.manualExpiresAt, now))
				)
			),
		executor
			.select({ userId: subscriptionSources.userId })
			.from(subscriptionSources)
			.leftJoin(subscriptions, eq(subscriptionSources.userId, subscriptions.userId))
			.where(
				and(
					eq(subscriptionSources.active, true),
					isNull(subscriptions.blockedAt),
					isNull(subscriptions.revokedAt)
				)
			)
	]);
	return Array.from(
		new Set([...subscriptionRows.map((row) => row.userId), ...sourceRows.map((row) => row.userId)])
	);
}

export async function countActiveSubscribers(now = new Date()): Promise<number> {
	return (await getActiveSubscriberIds(now)).length;
}

/** Hard safety cap on aggregated donor rows loaded from the database. */
const MAX_DONOR_ROWS = 1000;

const PUBLIC_DONORS_TTL_MS = 30_000;
let publicDonorsCache: { value: Set<string>; expiresAt: number } | null = null;

/** Whether the user is visible in the public donors leaderboard (for author badges). */
export async function isPublicDonor(userId: string | null | undefined): Promise<boolean> {
	if (!userId) return false;
	if (!publicDonorsCache || publicDonorsCache.expiresAt <= Date.now()) {
		const board = await getDonorLeaderboard('all', null);
		publicDonorsCache = {
			value: new Set(
				board.donors
					.map((donor) => donor.userId)
					.filter((id): id is string => typeof id === 'string' && id.length > 0)
			),
			expiresAt: Date.now() + PUBLIC_DONORS_TTL_MS
		};
	}
	return publicDonorsCache.value.has(userId);
}

export async function getDonorLeaderboard(
	period: DonorPeriod = 'all',
	/** null = show every visible donor (bounded by MAX_DONOR_ROWS). */
	limit: number | null = 50,
	now = new Date()
): Promise<PublicDonorLeaderboard> {
	const since = period === 'month' ? new Date(now.getTime() - 30 * 86_400_000) : null;
	const rows = await db
		.select({
			donorKey: donationLedger.donorKey,
			userId: donationLedger.userId,
			userName: user.name,
			userImage: user.image,
			userCustomAvatar: user.customAvatar,
			userTelegramAvatar: user.telegramAvatar,
			userDiscordAvatar: user.discordAvatar,
			showInDonorsList: user.showInDonorsList,
			anonymousInDonorsList: user.anonymousInDonorsList,
			showDonationAmount: user.showDonationAmount,
			isLifetime: subscriptions.isLifetime,
			blockedAt: subscriptions.blockedAt,
			revokedAt: subscriptions.revokedAt,
			totalRub: sum(donationLedger.amountRub),
			donationsCount: count(),
			lastDonationAt: max(donationLedger.createdAt)
		})
		.from(donationLedger)
		.leftJoin(user, eq(donationLedger.userId, user.id))
		.leftJoin(subscriptions, eq(donationLedger.userId, subscriptions.userId))
		.where(since ? gte(donationLedger.createdAt, since) : undefined)
		.groupBy(
			donationLedger.donorKey,
			donationLedger.userId,
			user.name,
			user.image,
			user.customAvatar,
			user.telegramAvatar,
			user.discordAvatar,
			user.showInDonorsList,
			user.anonymousInDonorsList,
			user.showDonationAmount,
			subscriptions.isLifetime,
			subscriptions.blockedAt,
			subscriptions.revokedAt
		)
		.orderBy(desc(sum(donationLedger.amountRub)))
		.limit(MAX_DONOR_ROWS);

	return buildPublicDonorLeaderboard(
		rows.map((row) => ({
			donorKey: row.donorKey,
			userId: row.userId,
			userName: row.userName,
			userImage: row.userImage,
			userCustomAvatar: row.userCustomAvatar,
			userTelegramAvatar: row.userTelegramAvatar,
			userDiscordAvatar: row.userDiscordAvatar,
			showInDonorsList: row.showInDonorsList,
			anonymousInDonorsList: row.anonymousInDonorsList,
			showDonationAmount: row.showDonationAmount,
			isLifetime: Boolean(row.isLifetime && !row.blockedAt && !row.revokedAt),
			totalRub: Number(row.totalRub) || 0,
			donationsCount: Number(row.donationsCount) || 0,
			lastDonationAt: toDate(row.lastDonationAt)
		})),
		period,
		limit
	);
}

/**
 * All-time listening seconds and current / longest listening streak for each user.
 * Read by the donors leaderboard enrichment and the profile standings block.
 */
export async function getListeningStatsForUsers(
	userIds: string[],
	now = new Date()
): Promise<Map<string, PublicListeningSummary>> {
	const ids = Array.from(new Set(userIds.filter(Boolean)));
	const result = new Map<string, PublicListeningSummary>();
	if (ids.length === 0) return result;

	const [totalRows, streaks] = await Promise.all([
		db
			.select({
				userId: dailyListeningStats.userId,
				totalSeconds: sum(dailyListeningStats.totalSeconds)
			})
			.from(dailyListeningStats)
			.where(inArray(dailyListeningStats.userId, ids))
			.groupBy(dailyListeningStats.userId),
		loadListeningStreaksForUsers(ids, now)
	]);
	const totalsById = new Map(
		totalRows.map((row) => [row.userId, Number(row.totalSeconds) || 0] as const)
	);
	for (const id of ids) {
		const streak = streaks.get(id);
		result.set(id, {
			listeningSeconds: totalsById.get(id) ?? 0,
			listeningStreak: streak?.current ?? 0,
			maxListeningStreak: streak?.max ?? 0
		});
	}
	return result;
}

/** Donation ranking with the authors' listening hours and streaks attached. */
export async function getDonorLeaderboardWithListeningStats(
	period: DonorPeriod = 'all',
	limit: number | null = 50,
	now = new Date()
): Promise<PublicDonorLeaderboard> {
	const board = await getDonorLeaderboard(period, limit, now);
	const ids = board.donors.flatMap((donor) => (donor.userId ? [donor.userId] : []));
	if (ids.length === 0) return board;

	const stats = await getListeningStatsForUsers(ids, now);
	return {
		...board,
		donors: board.donors.map((donor) => {
			const summary = donor.userId ? stats.get(donor.userId) : undefined;
			return summary ? { ...donor, ...summary } : donor;
		})
	};
}

const EMPTY_LEADERBOARD = (kind: 'listening' | 'streaks'): PublicDonorLeaderboard => ({
	kind,
	period: 'all',
	donors: [],
	totalDonorsCount: 0,
	hiddenDonorsCount: 0
});

/** Top listeners by all-time listening time from daily_listening_stats. */
export async function getListeningLeaderboard(
	limit: number | null = 50,
	now = new Date(),
	period: DonorPeriod = 'all'
): Promise<PublicDonorLeaderboard> {
	const sinceDate =
		period === 'month' ? moscowDateKey(new Date(now.getTime() - 29 * 86_400_000)) : null;
	const rows = await db
		.select({
			userId: dailyListeningStats.userId,
			userName: user.name,
			userImage: user.image,
			userCustomAvatar: user.customAvatar,
			userTelegramAvatar: user.telegramAvatar,
			userDiscordAvatar: user.discordAvatar,
			showInDonorsList: user.showInDonorsList,
			anonymousInDonorsList: user.anonymousInDonorsList,
			isLifetime: subscriptions.isLifetime,
			blockedAt: subscriptions.blockedAt,
			revokedAt: subscriptions.revokedAt,
			listeningSeconds: sum(dailyListeningStats.totalSeconds)
		})
		.from(dailyListeningStats)
		.innerJoin(user, eq(dailyListeningStats.userId, user.id))
		.leftJoin(subscriptions, eq(user.id, subscriptions.userId))
		.where(
			sinceDate
				? and(isNotNull(dailyListeningStats.userId), gte(dailyListeningStats.date, sinceDate))
				: isNotNull(dailyListeningStats.userId)
		)
		.groupBy(
			dailyListeningStats.userId,
			user.name,
			user.image,
			user.customAvatar,
			user.telegramAvatar,
			user.discordAvatar,
			user.showInDonorsList,
			user.anonymousInDonorsList,
			subscriptions.isLifetime,
			subscriptions.blockedAt,
			subscriptions.revokedAt
		)
		.orderBy(desc(sum(dailyListeningStats.totalSeconds)))
		.limit(MAX_DONOR_ROWS);

	const ids = rows.flatMap((row) => (row.userId ? [row.userId] : []));
	if (ids.length === 0) return EMPTY_LEADERBOARD('listening');
	const streaks = await loadListeningStreaksForUsers(ids, now, sinceDate ?? undefined);
	return buildPublicListeningLeaderboard(
		rows.flatMap((row) => {
			if (!row.userId) return [];
			return [
				{
					userId: row.userId,
					userName: row.userName,
					userImage: row.userImage,
					userCustomAvatar: row.userCustomAvatar,
					userTelegramAvatar: row.userTelegramAvatar,
					userDiscordAvatar: row.userDiscordAvatar,
					showInDonorsList: row.showInDonorsList,
					anonymousInDonorsList: row.anonymousInDonorsList,
					isLifetime: Boolean(row.isLifetime && !row.blockedAt && !row.revokedAt),
					listeningSeconds: Number(row.listeningSeconds) || 0,
					listeningStreak: streaks.get(row.userId)?.current ?? 0,
					maxListeningStreak: streaks.get(row.userId)?.max ?? 0
				}
			];
		}),
		'listening',
		limit
	);
}

/** Top listeners by their current listening streak (longest record breaks ties). */
export async function getStreakLeaderboard(
	limit: number | null = 50,
	now = new Date(),
	period: DonorPeriod = 'all'
): Promise<PublicDonorLeaderboard> {
	const sinceDate =
		period === 'month' ? moscowDateKey(new Date(now.getTime() - 29 * 86_400_000)) : null;
	const streaks = await loadListeningStreaksForUsers(undefined, now, sinceDate ?? undefined);
	const ids = Array.from(streaks.entries())
		.filter(([, summary]) => summary.current > 0 || summary.max > 0)
		.sort(([aId, a], [bId, b]) => b.current - a.current || b.max - a.max || aId.localeCompare(bId))
		.slice(0, MAX_DONOR_ROWS)
		.map(([userId]) => userId);
	if (ids.length === 0) return EMPTY_LEADERBOARD('streaks');

	const [userRows, totalRows] = await Promise.all([
		db
			.select({
				id: user.id,
				name: user.name,
				image: user.image,
				customAvatar: user.customAvatar,
				telegramAvatar: user.telegramAvatar,
				discordAvatar: user.discordAvatar,
				showInDonorsList: user.showInDonorsList,
				anonymousInDonorsList: user.anonymousInDonorsList,
				isLifetime: subscriptions.isLifetime,
				blockedAt: subscriptions.blockedAt,
				revokedAt: subscriptions.revokedAt
			})
			.from(user)
			.leftJoin(subscriptions, eq(user.id, subscriptions.userId))
			.where(inArray(user.id, ids)),
		db
			.select({
				userId: dailyListeningStats.userId,
				totalSeconds: sum(dailyListeningStats.totalSeconds)
			})
			.from(dailyListeningStats)
			.where(inArray(dailyListeningStats.userId, ids))
			.groupBy(dailyListeningStats.userId)
	]);
	const usersById = new Map(userRows.map((row) => [row.id, row] as const));
	const totalsById = new Map(
		totalRows.map((row) => [row.userId, Number(row.totalSeconds) || 0] as const)
	);
	return buildPublicListeningLeaderboard(
		ids.flatMap((id) => {
			const row = usersById.get(id);
			if (!row) return [];
			const streak = streaks.get(id);
			return [
				{
					userId: id,
					userName: row.name,
					userImage: row.image,
					userCustomAvatar: row.customAvatar,
					userTelegramAvatar: row.telegramAvatar,
					userDiscordAvatar: row.discordAvatar,
					showInDonorsList: row.showInDonorsList,
					anonymousInDonorsList: row.anonymousInDonorsList,
					isLifetime: Boolean(row.isLifetime && !row.blockedAt && !row.revokedAt),
					listeningSeconds: totalsById.get(id) ?? 0,
					listeningStreak: streak?.current ?? 0,
					maxListeningStreak: streak?.max ?? 0
				}
			];
		}),
		'streaks',
		limit
	);
}

export interface UserLeaderboardStanding {
	donationPlace: number | null;
	donationTotalRub: number;
	donationCount: number;
	listeningPlace: number | null;
	listeningSeconds: number;
	streakPlace: number | null;
}

/** The current user's places in the three all-time tops (null when hidden / outside the bounded top). */
export async function getUserLeaderboardStanding(
	userId: string,
	now = new Date()
): Promise<UserLeaderboardStanding> {
	const [donationsBoard, listeningBoard, streakBoard, donationSummary, [listeningTotal]] =
		await Promise.all([
			getDonorLeaderboard('all', null, now),
			getListeningLeaderboard(null, now),
			getStreakLeaderboard(null, now),
			getUserDonationSummary(userId),
			db
				.select({ totalSeconds: sum(dailyListeningStats.totalSeconds) })
				.from(dailyListeningStats)
				.where(eq(dailyListeningStats.userId, userId))
		]);
	const placeIn = (board: PublicDonorLeaderboard) =>
		board.donors.find((entry) => entry.userId === userId)?.rank ?? null;

	return {
		donationPlace: placeIn(donationsBoard),
		donationTotalRub: donationSummary.totalRub,
		donationCount: donationSummary.donationsCount,
		listeningPlace: placeIn(listeningBoard),
		listeningSeconds: Number(listeningTotal?.totalSeconds) || 0,
		streakPlace: placeIn(streakBoard)
	};
}
