import { adminStrings } from '$lib/shared/constants';
import { formatDecimalHours, formatStatNumber, pluralRu } from '$lib/shared/lib/utils';
import { formatListeningDuration } from '$lib/entities/analytics';
import type { AdminAnalyticsPageData } from '$lib/server/admin-analytics-page';

/** Display types derived from the page load so the parts cannot drift from the loader. */
export type AnalyticsSummary = AdminAnalyticsPageData['summary'];
export type AnalyticsRevenue = AdminAnalyticsPageData['revenue'];
export type AnalyticsRevenueRow = AnalyticsRevenue['recent'][number];
export type AnalyticsDailyPoint = AdminAnalyticsPageData['dailyBreakdown'][number];
export type AnalyticsTopBook = AdminAnalyticsPageData['topBooks'][number];
export type AnalyticsTopChapter = AdminAnalyticsPageData['topChapters'][number];
export type AnalyticsRecentSession = AdminAnalyticsPageData['recentSessions'][number];

export type AnalyticsSummaryCardKey =
	'totalTime' | 'sessions' | 'listeners' | 'avgSession' | 'likes' | 'revenue';

export interface AnalyticsSummaryCard {
	key: AnalyticsSummaryCardKey;
	label: string;
	value: string;
	subtext: string;
}

export function formatMoney(value: number): string {
	return Number(value || 0).toLocaleString('ru-RU');
}

export function donationWord(value: number): string {
	return pluralRu(
		value,
		adminStrings.analyticsDonationWords.one,
		adminStrings.analyticsDonationWords.few,
		adminStrings.analyticsDonationWords.many
	);
}

export function averageSessionSeconds(summary: AnalyticsSummary): number {
	return summary.totalSessions > 0 ? Math.round(summary.totalSeconds / summary.totalSessions) : 0;
}

export function averageDonationRub(revenue: AnalyticsRevenue): number {
	return revenue.donationsCount > 0 ? Math.round(revenue.totalRub / revenue.donationsCount) : 0;
}

export function buildSummaryCards(
	summary: AnalyticsSummary,
	revenue: AnalyticsRevenue
): AnalyticsSummaryCard[] {
	return [
		{
			key: 'totalTime',
			label: adminStrings.analyticsTotalTimeLabel,
			value: `${formatDecimalHours(summary.totalSeconds)}${adminStrings.analyticsHoursSuffix}`,
			subtext: summary.formattedTotalTime
		},
		{
			key: 'sessions',
			label: adminStrings.analyticsTotalSessionsLabel,
			value: summary.totalSessions.toLocaleString('ru-RU'),
			subtext: adminStrings.analyticsSuccessSessionsSub
		},
		{
			key: 'listeners',
			label: adminStrings.analyticsUniqueListenersLabel,
			value: summary.uniqueListeners.toLocaleString('ru-RU'),
			subtext: adminStrings.analyticsRegisteredSub
		},
		{
			key: 'avgSession',
			label: adminStrings.analyticsAvgSessionLabel,
			value: formatListeningDuration(averageSessionSeconds(summary)).formatted,
			subtext: adminStrings.analyticsPerListenSub
		},
		{
			key: 'likes',
			label: adminStrings.analyticsLikesLabel,
			value: summary.likes.toLocaleString('ru-RU'),
			subtext: adminStrings.analyticsLikesSub
		},
		{
			key: 'revenue',
			label: adminStrings.analyticsRevenueLabel,
			value: `${formatMoney(revenue.totalRub)} ₽`,
			subtext: `${adminStrings.analyticsLast30DaysPrefix}${formatMoney(revenue.last30Rub)} ₽`
		}
	];
}

// --- Daily activity chart -------------------------------------------------

export interface AnalyticsChartRow extends AnalyticsDailyPoint {
	value: number;
}

/** Small libraries read better in minutes; switch the whole chart at one hour. */
export function useMinuteChart(totalSeconds: number): boolean {
	return totalSeconds < 3600;
}

export function chartUnitLabel(useMinutes: boolean): string {
	return useMinutes ? adminStrings.analyticsChartMinUnit : adminStrings.analyticsChartHourUnit;
}

export function chartActivityWord(useMinutes: boolean): string {
	return useMinutes
		? adminStrings.analyticsDailyActivityMinutes
		: adminStrings.analyticsDailyActivityHours;
}

export function buildChartRows(
	days: readonly AnalyticsDailyPoint[],
	useMinutes: boolean
): AnalyticsChartRow[] {
	return days.map((day) => ({ ...day, value: useMinutes ? day.minutes : day.hours }));
}

export function chartPeakValue(rows: readonly AnalyticsChartRow[], useMinutes: boolean): number {
	if (rows.length === 0) return 1;
	return Math.max(...rows.map((day) => day.value), useMinutes ? 1 : 0.1);
}

export function chartBarHeight(value: number, maxValue: number): number {
	return value > 0 ? Math.max(4, Math.round((value / maxValue) * 100)) : 0;
}

/** Hovered bar wins; otherwise fall back to the last day with activity, then the last day. */
export function pickActiveChartDay(
	rows: readonly AnalyticsChartRow[],
	hoveredDate: string | null
): AnalyticsChartRow | null {
	if (hoveredDate) {
		const match = rows.find((day) => day.date === hoveredDate);
		if (match) return match;
	}
	for (let i = rows.length - 1; i >= 0; i--) {
		if (rows[i].value > 0) return rows[i];
	}
	return rows[rows.length - 1] ?? null;
}

export function chartDayAriaLabel(day: AnalyticsChartRow, unit: string): string {
	return `${day.date}: ${formatStatNumber(day.value)} ${unit}, ${day.sessionsCount} ${pluralRu(day.sessionsCount, ...adminStrings.analyticsSessionForms)}`;
}

// --- Donations -------------------------------------------------------------

export interface DonationFilterOption {
	value: string;
	label: string;
}

export const DONATION_SORT_OPTIONS: DonationFilterOption[] = [
	{ value: 'new', label: adminStrings.analyticsSortNew },
	{ value: 'old', label: adminStrings.analyticsSortOld },
	{ value: 'amount_desc', label: adminStrings.analyticsSortAmountDesc },
	{ value: 'amount_asc', label: adminStrings.analyticsSortAmountAsc }
];

export const DONATION_SOURCE_OPTIONS: DonationFilterOption[] = [
	{ value: 'all', label: adminStrings.analyticsSourceAll },
	{ value: 'sber', label: adminStrings.analyticsSourceSber },
	{ value: 'manual', label: adminStrings.analyticsSourceManual },
	{ value: 'boosty', label: adminStrings.analyticsSourceBoosty },
	{ value: 'ton', label: adminStrings.analyticsSourceTon }
];

export interface DonationFilterState {
	query: string;
	period: string;
	source: string;
	sort: string;
}

export const RECENT_DONATIONS_LIMIT = 10;

export function recentDonationSlice(
	donations: readonly AnalyticsRevenueRow[]
): AnalyticsRevenueRow[] {
	return donations.slice(0, RECENT_DONATIONS_LIMIT);
}

/** Mirrors the modal filters: search over name/id/note, period in days, source, order. */
export function filterDonations(
	donations: readonly AnalyticsRevenueRow[],
	state: DonationFilterState,
	now: number = Date.now()
): AnalyticsRevenueRow[] {
	const query = state.query.trim().toLowerCase();
	const cutoff = state.period === 'all' ? null : now - Number(state.period) * 86400000;
	return donations
		.filter((donation) => {
			const created = new Date(donation.createdAt).getTime();
			if (cutoff != null && created < cutoff) return false;
			if (state.source !== 'all' && donation.source !== state.source) return false;
			if (!query) return true;
			return [donation.userName, donation.userId, donation.note]
				.filter(Boolean)
				.some((value) => String(value).toLowerCase().includes(query));
		})
		.sort((a, b) => {
			if (state.sort === 'old')
				return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
			if (state.sort === 'amount_desc') return b.amountRub - a.amountRub;
			if (state.sort === 'amount_asc') return a.amountRub - b.amountRub;
			return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
		});
}

export function donationDisplayName(donation: AnalyticsRevenueRow): string {
	return donation.userName || donation.userId || adminStrings.analyticsDeletedDonor;
}

export function donationDaysText(days: number | null): string {
	if (days == null) return '';
	return `${days} ${pluralRu(days, ...adminStrings.analyticsDayForms)}`;
}

export type DonationListVariant = 'recent' | 'full';

export function donationNote(donation: AnalyticsRevenueRow, variant: DonationListVariant): string {
	if (donation.note) return donation.note;
	return variant === 'recent'
		? donationDaysText(donation.days)
		: adminStrings.analyticsDonationDefaultNote;
}

export function donationPriceLabel(pricePerDay: number | null): string {
	return pricePerDay != null ? pricePerDay + adminStrings.analyticsPerDayUnit : '—';
}

export function bookSessionsLabel(sessionsCount: number): string {
	return `${sessionsCount} ${pluralRu(sessionsCount, ...adminStrings.analyticsListenForms)}`;
}

export function chapterSubtitle(chapter: AnalyticsTopChapter): string {
	return `${chapter.bookTitle ?? ''} • ${bookSessionsLabel(chapter.sessionsCount)} • ${
		chapter.versionId === 'default'
			? adminStrings.analyticsVersionNew
			: adminStrings.analyticsVersionOld
	}`;
}
