import { strings } from '$lib/shared/constants';
import { formatDecimalHours, pluralRu } from '$lib/shared/lib/utils';
import type { LeaderboardKind, PublicDonorEntry } from '$lib/entities/donor';

export function donationWord(count: number): string {
	return pluralRu(count, ...strings.donors.donationForms);
}

export function formatListeningHours(seconds: number): string {
	return `${formatDecimalHours(seconds)} ${strings.donors.hoursShort}`;
}

export function formatStreakDays(days: number): string {
	const safeDays = Math.max(0, Math.floor(days));
	return `${safeDays} ${pluralRu(safeDays, ...strings.donors.dayForms)}`;
}

/** Secondary line under an entry: the other leaderboard metrics stay visible in every tab. */
export function donorSecondaryLine(entry: PublicDonorEntry, kind: LeaderboardKind): string {
	if (entry.isAnonymousInTops) return strings.donors.anonymousDetails;
	const hours = formatListeningHours(entry.listeningSeconds);
	const streak = formatStreakDays(entry.listeningStreak);
	const record = formatStreakDays(entry.maxListeningStreak);
	if (kind === 'donations') {
		const donations = `${entry.donationsCount} ${donationWord(entry.donationsCount)}`;
		// Deleted accounts are anonymized: there is no listening statistics for them.
		return entry.userId
			? `${donations} · ${hours} · ${strings.donors.streakPrefix} ${streak}`
			: donations;
	}
	if (kind === 'listening') {
		return `${strings.donors.streakPrefix} ${streak} · ${strings.donors.recordPrefix} ${record}`;
	}
	return `${hours} · ${strings.donors.recordPrefix} ${record}`;
}

export function medalAccent(rank: number): string {
	if (rank === 1) return 'border-warning-400/50 bg-warning-500/15 text-warning-500';
	if (rank === 2) return 'border-slate-400/45 bg-slate-400/15 text-slate-400';
	return 'border-orange-400/45 bg-orange-500/15 text-orange-400';
}

export function podiumOrderClass(rank: number): string {
	if (rank === 1) return 'sm:order-2';
	if (rank === 2) return 'sm:order-1';
	return 'sm:order-3';
}

export function podiumPedestalClass(rank: number): string {
	if (rank === 1)
		return 'h-16 bg-linear-to-b from-warning-400/25 to-warning-500/5 border-warning-400/35 text-warning-500';
	if (rank === 2)
		return 'h-10 bg-linear-to-b from-slate-400/20 to-slate-400/5 border-slate-400/30 text-slate-400';
	return 'h-6 bg-linear-to-b from-orange-400/20 to-orange-500/5 border-orange-400/30 text-orange-400';
}

export function splitDonors<T>(donors: readonly T[]): { topThree: T[]; rest: T[] } {
	return { topThree: donors.slice(0, 3), rest: donors.slice(3) };
}
