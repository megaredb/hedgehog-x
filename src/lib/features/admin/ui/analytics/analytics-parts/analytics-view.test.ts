import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminStrings } from '$lib/shared/constants';
import { formatDecimalHours } from '$lib/shared/lib/utils';
import { formatListeningDuration } from '$lib/entities/analytics';
import {
	averageDonationRub,
	averageSessionSeconds,
	bookSessionsLabel,
	buildChartRows,
	buildSummaryCards,
	chapterSubtitle,
	chartActivityWord,
	chartBarHeight,
	chartDayAriaLabel,
	chartPeakValue,
	chartUnitLabel,
	donationDaysText,
	donationDisplayName,
	donationNote,
	donationPriceLabel,
	donationWord,
	filterDonations,
	formatMoney,
	pickActiveChartDay,
	recentDonationSlice,
	useMinuteChart,
	type AnalyticsDailyPoint,
	type AnalyticsRevenue,
	type AnalyticsRevenueRow,
	type AnalyticsSummary
} from './analytics-view';

function summary(overrides: Partial<AnalyticsSummary> = {}): AnalyticsSummary {
	return {
		totalHours: 1.5,
		totalSeconds: 5400,
		totalSessions: 312,
		uniqueListeners: 84,
		likes: 96,
		formattedTotalTime: '1 ч 30 мин',
		...overrides
	};
}

function revenue(overrides: Partial<AnalyticsRevenue> = {}): AnalyticsRevenue {
	return {
		totalRub: 128400,
		donationsCount: 37,
		donors: 28,
		lastDonationAt: null,
		last30Rub: 21300,
		last30Count: 6,
		recent: [],
		...overrides
	};
}

function donation(
	id: string,
	createdAt: string,
	overrides: Partial<AnalyticsRevenueRow> = {}
): AnalyticsRevenueRow {
	return {
		id,
		userId: 'u-' + id,
		userName: 'Анна ' + id,
		donorKey: 'donor-' + id,
		source: 'sber',
		amountRub: 100,
		pricePerDay: 10,
		days: null,
		note: null,
		createdAt: new Date(createdAt),
		...overrides
	};
}

function day(date: string, minutes: number, hours: number): AnalyticsDailyPoint {
	return { date, totalSeconds: minutes * 60, sessionsCount: 1, minutes, hours };
}

describe('analytics summary cards', () => {
	it('formats money and pluralizes donations in Russian', () => {
		assert.equal(formatMoney(12345), (12345).toLocaleString('ru-RU'));
		assert.equal(formatMoney(0), '0');
		assert.equal(donationWord(1), 'донат');
		assert.equal(donationWord(2), 'доната');
		assert.equal(donationWord(5), 'донатов');
		assert.equal(donationWord(11), 'донатов');
	});

	it('computes the average session and handles an empty list safely', () => {
		assert.equal(averageSessionSeconds(summary()), 17);
		assert.equal(averageSessionSeconds(summary({ totalSessions: 0 })), 0);
		assert.equal(averageSessionSeconds(summary({ totalSeconds: 0, totalSessions: 0 })), 0);
	});

	it('builds six cards in the original order with the original values', () => {
		const cards = buildSummaryCards(summary(), revenue());
		assert.deepEqual(
			cards.map((card) => card.key),
			['totalTime', 'sessions', 'listeners', 'avgSession', 'likes', 'revenue']
		);
		assert.equal(cards[0].value, formatDecimalHours(5400) + adminStrings.analyticsHoursSuffix);
		assert.equal(cards[0].subtext, '1 ч 30 мин');
		assert.equal(cards[1].value, '312');
		assert.equal(cards[2].value, '84');
		assert.equal(cards[3].value, formatListeningDuration(17).formatted);
		assert.equal(cards[4].value, '96');
		assert.equal(cards[5].value, formatMoney(128400) + ' ₽');
		assert.equal(
			cards[5].subtext,
			adminStrings.analyticsLast30DaysPrefix + formatMoney(21300) + ' ₽'
		);
	});

	it('computes the average donation and tolerates no donations', () => {
		assert.equal(averageDonationRub(revenue()), Math.round(128400 / 37));
		assert.equal(averageDonationRub(revenue({ donationsCount: 0, totalRub: 0 })), 0);
	});
});

describe('analytics daily activity chart', () => {
	it('switches to minutes below one hour of total listening', () => {
		assert.equal(useMinuteChart(3599), true);
		assert.equal(useMinuteChart(3600), false);
		assert.equal(chartUnitLabel(true), adminStrings.analyticsChartMinUnit);
		assert.equal(chartUnitLabel(false), adminStrings.analyticsChartHourUnit);
		assert.equal(chartActivityWord(true), adminStrings.analyticsDailyActivityMinutes);
	});

	it('builds chart rows in the selected unit without mutating the source', () => {
		const days = [day('2026-01-01', 10, 0.17), day('2026-01-02', 0, 0)];
		const minutes = buildChartRows(days, true);
		assert.equal(minutes[0].value, 10);
		assert.equal(minutes[1].value, 0);
		assert.equal(buildChartRows(days, false)[0].value, 0.17);
		assert.equal('value' in days[0], false);
	});

	it('keeps the floor for the peak and the 4% minimum bar height', () => {
		assert.equal(chartPeakValue([], true), 1);
		assert.equal(chartPeakValue([{ ...day('2026-01-01', 0, 0), value: 0 }], true), 1);
		assert.equal(chartPeakValue([{ ...day('2026-01-01', 0, 0), value: 0 }], false), 0.1);
		assert.equal(chartPeakValue([{ ...day('2026-01-01', 5, 0.1), value: 5 }], true), 5);
		assert.equal(chartBarHeight(0, 5), 0);
		assert.equal(chartBarHeight(1, 1000), 4);
		assert.equal(chartBarHeight(50, 100), 50);
	});

	it('picks the hovered day, otherwise the last day with activity', () => {
		const rows = buildChartRows(
			[day('2026-01-01', 0, 0), day('2026-01-02', 15, 0.25), day('2026-01-03', 0, 0)],
			true
		);
		assert.equal(pickActiveChartDay(rows, '2026-01-01')?.date, '2026-01-01');
		assert.equal(pickActiveChartDay(rows, '2026-01-02')?.date, '2026-01-02');
		assert.equal(pickActiveChartDay(rows, 'нет такой даты')?.date, '2026-01-02');
		assert.equal(pickActiveChartDay(rows, null)?.date, '2026-01-02');
		assert.equal(pickActiveChartDay([], null), null);
		const zeros = buildChartRows([day('2026-01-01', 0, 0), day('2026-01-02', 0, 0)], true);
		assert.equal(pickActiveChartDay(zeros, null)?.date, '2026-01-02');
	});

	it('describes a bar for assistive technology', () => {
		const row = { ...day('2026-01-02', 12.5, 0.2), value: 12.5, sessionsCount: 3 };
		const label = chartDayAriaLabel(row, 'ч');
		assert.ok(label.startsWith('2026-01-02: 12,5 ч, 3 '));
		assert.ok(label.includes('сесси'));
	});
});

describe('analytics donations', () => {
	const rows = [
		donation('a', '2026-01-20T00:00:00Z', { amountRub: 100, userName: 'Анна', note: 'На озвучку' }),
		donation('b', '2026-01-10T00:00:00Z', {
			amountRub: 300,
			userName: 'Борис',
			source: 'boosty',
			userId: 'u-b'
		}),
		donation('c', '2026-01-01T00:00:00Z', {
			amountRub: 200,
			userName: null,
			userId: '107',
			source: 'manual'
		})
	];
	const state = { query: '', period: 'all', source: 'all', sort: 'new' };

	it('sorts newest, oldest and by amount', () => {
		assert.deepEqual(
			filterDonations(rows, state).map((row) => row.id),
			['a', 'b', 'c']
		);
		assert.deepEqual(
			filterDonations(rows, { ...state, sort: 'old' }).map((row) => row.id),
			['c', 'b', 'a']
		);
		assert.deepEqual(
			filterDonations(rows, { ...state, sort: 'amount_desc' }).map((row) => row.id),
			['b', 'c', 'a']
		);
		assert.deepEqual(
			filterDonations(rows, { ...state, sort: 'amount_asc' }).map((row) => row.id),
			['a', 'c', 'b']
		);
		assert.deepEqual(
			filterDonations(rows, state).map((row) => row.id),
			['a', 'b', 'c'],
			'фильтр не мутирует исходный массив'
		);
	});

	it('searches name, user id and note without case sensitivity', () => {
		assert.deepEqual(
			filterDonations(rows, { ...state, query: '  анна ' }).map((row) => row.id),
			['a']
		);
		assert.deepEqual(
			filterDonations(rows, { ...state, query: '107' }).map((row) => row.id),
			['c']
		);
		assert.deepEqual(
			filterDonations(rows, { ...state, query: 'ОЗВУЧКУ' }).map((row) => row.id),
			['a']
		);
		assert.equal(filterDonations(rows, { ...state, query: 'нет такого' }).length, 0);
	});

	it('filters by source and by day period relative to the passed now', () => {
		assert.deepEqual(
			filterDonations(rows, { ...state, source: 'boosty' }).map((row) => row.id),
			['b']
		);
		const now = Date.UTC(2026, 1, 1);
		assert.deepEqual(
			filterDonations(rows, { ...state, period: '30' }, now).map((row) => row.id),
			['a', 'b']
		);
		assert.deepEqual(
			filterDonations(rows, { ...state, period: '365' }, now).map((row) => row.id),
			['a', 'b', 'c']
		);
	});

	it('shows no more than ten recent donations in the revenue card', () => {
		const many = Array.from({ length: 14 }, (_, i) => donation('d' + i, '2026-01-01T00:00:00Z'));
		assert.equal(recentDonationSlice(many).length, 10);
		assert.equal(recentDonationSlice(many)[0].id, 'd0');
	});

	it('renders donor name, note, days and per-day price fallbacks', () => {
		assert.equal(donationDisplayName(rows[0]), 'Анна');
		assert.equal(donationDisplayName(rows[2]), '107');
		assert.equal(
			donationDisplayName(donation('x', '2026-01-01T00:00:00Z', { userName: '', userId: null })),
			adminStrings.analyticsDeletedDonor
		);
		assert.equal(donationDaysText(null), '');
		assert.equal(donationDaysText(1), '1 день');
		assert.equal(donationDaysText(2), '2 дня');
		assert.equal(donationDaysText(5), '5 дней');
		assert.equal(donationNote(rows[0], 'recent'), 'На озвучку');
		assert.equal(donationNote(rows[1], 'recent'), '');
		assert.equal(donationNote({ ...rows[1], days: 3 }, 'recent'), '3 дня');
		assert.equal(donationNote(rows[1], 'full'), adminStrings.analyticsDonationDefaultNote);
		assert.equal(donationPriceLabel(10), '10' + adminStrings.analyticsPerDayUnit);
		assert.equal(donationPriceLabel(null), '—');
	});

	it('describes top books and chapters', () => {
		assert.equal(bookSessionsLabel(1), '1 прослушивание');
		assert.equal(bookSessionsLabel(3), '3 прослушивания');
		assert.equal(bookSessionsLabel(5), '5 прослушиваний');
		const chapter = {
			chapterId: 'c1',
			chapterTitle: 'Глава',
			chapterNumber: 1,
			versionId: 'default',
			volumeTitle: 'Том',
			bookTitle: 'Книга',
			totalSeconds: 120,
			sessionsCount: 2,
			formattedDuration: '2 мин'
		};
		assert.equal(chapterSubtitle(chapter), 'Книга • 2 прослушивания • Новая версия');
		assert.equal(
			chapterSubtitle({ ...chapter, bookTitle: null, versionId: 'old' }),
			' • 2 прослушивания • Старая версия'
		);
	});
});
