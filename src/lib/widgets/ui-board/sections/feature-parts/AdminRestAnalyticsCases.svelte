<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import { formatListeningDuration } from '$lib/entities/analytics';
	import type { AdminHomePageData } from '$lib/server/admin-home-page';
	import {
		AnalyticsActivityCard,
		AnalyticsPageHeader,
		AnalyticsRecentSessionsCard,
		AnalyticsRevenueCard,
		AnalyticsSummaryCards,
		AnalyticsTopBooksCard,
		AnalyticsTopChaptersCard,
		AnalyticsUmamiCard,
		type AnalyticsDailyPoint,
		type AnalyticsRecentSession,
		type AnalyticsRevenue,
		type AnalyticsSummary,
		type AnalyticsTopBook,
		type AnalyticsTopChapter
	} from '$lib/features/admin/ui/analytics/analytics-parts';
	import {
		ErrorLogCard,
		ErrorsCountCards,
		ErrorsFilters,
		type ErrorCounts,
		type ErrorLogEntry
	} from '$lib/features/admin/ui/errors/errors-parts';
	import {
		HomeQuickActions,
		HomeRecentBooks,
		HomeStatsGrid
	} from '$lib/features/admin/ui/home/home-parts';

	// Demo props only: the parts are real production components, the fixtures below
	// replace page load data. Callbacks are no-ops and no form is submitted by the board.
	const noop = () => {};

	const DEMO_DAILY_MINUTES: Array<[string, number, number]> = [
		['2026-12-11', 42, 9],
		['2026-12-12', 65, 12],
		['2026-12-13', 38, 7],
		['2026-12-14', 90, 17],
		['2026-12-15', 74, 14],
		['2026-12-16', 18, 4],
		['2026-12-17', 0, 0],
		['2026-12-18', 55, 11],
		['2026-12-19', 81, 15],
		['2026-12-20', 63, 12],
		['2026-12-21', 96, 18],
		['2026-12-22', 70, 13],
		['2026-12-23', 44, 8],
		['2026-12-24', 52, 10]
	];

	const DEMO_DAILY: AnalyticsDailyPoint[] = DEMO_DAILY_MINUTES.map(([date, minutes, sessions]) => ({
		date,
		totalSeconds: minutes * 60,
		sessionsCount: sessions,
		minutes,
		hours: Math.round((minutes / 60) * 100) / 100
	}));

	const DEMO_TOTAL_SECONDS = DEMO_DAILY.reduce((total, day) => total + day.totalSeconds, 0);

	const DEMO_SUMMARY: AnalyticsSummary = {
		totalHours: Math.round((DEMO_TOTAL_SECONDS / 3600) * 100) / 100,
		totalSeconds: DEMO_TOTAL_SECONDS,
		totalSessions: 312,
		uniqueListeners: 84,
		likes: 96,
		formattedTotalTime: formatListeningDuration(DEMO_TOTAL_SECONDS).formatted
	};

	const DEMO_REVENUE: AnalyticsRevenue = {
		totalRub: 128400,
		donationsCount: 37,
		donors: 28,
		lastDonationAt: new Date('2026-12-22T10:15:00Z'),
		last30Rub: 21300,
		last30Count: 6,
		recent: [
			{
				id: 'w28-donation-1',
				userId: '101',
				userName: 'Анна Ковалёва',
				donorKey: '101',
				source: 'sber',
				amountRub: 1490,
				pricePerDay: 10,
				days: null,
				note: 'На новую главу',
				createdAt: new Date('2026-12-22T10:15:00Z')
			},
			{
				id: 'w28-donation-2',
				userId: '102',
				userName: 'Илья Петров',
				donorKey: '102',
				source: 'boosty',
				amountRub: 500,
				pricePerDay: 10,
				days: 50,
				note: null,
				createdAt: new Date('2026-12-20T18:40:00Z')
			},
			{
				id: 'w28-donation-3',
				userId: 'telegram-118273',
				userName: null,
				donorKey: 'telegram-118273',
				source: 'manual',
				amountRub: 300,
				pricePerDay: 10,
				days: 30,
				note: 'Ручная выдача подписки',
				createdAt: new Date('2026-12-18T08:05:00Z')
			},
			{
				id: 'w28-donation-4',
				userId: '104',
				userName: 'Мария Соколова',
				donorKey: '104',
				source: 'ton',
				amountRub: 1200,
				pricePerDay: null,
				days: null,
				note: null,
				createdAt: new Date('2026-12-15T21:10:00Z')
			}
		]
	};

	const DEMO_TOP_BOOKS: AnalyticsTopBook[] = [
		{
			bookId: 'w28-book-1',
			title: 'Хроники Тишины',
			coverUrl: '/img/overlord.webp',
			totalSeconds: 19800,
			sessionsCount: 74,
			hours: 5.5,
			formattedDuration: '5 ч 30 мин'
		},
		{
			bookId: 'w28-book-2',
			title: 'Северный ветер',
			coverUrl: '/img/mushoku_tensei.webp',
			totalSeconds: 12600,
			sessionsCount: 51,
			hours: 3.5,
			formattedDuration: '3 ч 30 мин'
		},
		{
			bookId: 'w28-book-3',
			title: 'Тихий причал',
			coverUrl: null,
			totalSeconds: 5400,
			sessionsCount: 22,
			hours: 1.5,
			formattedDuration: '1 ч 30 мин'
		}
	];

	const DEMO_TOP_CHAPTERS: AnalyticsTopChapter[] = [
		{
			chapterId: 'w28-chapter-1',
			chapterTitle: 'Эхо в коридоре',
			chapterNumber: 1,
			versionId: 'default',
			volumeTitle: 'Начало',
			bookTitle: 'Хроники Тишины',
			totalSeconds: 7200,
			sessionsCount: 28,
			formattedDuration: '2 ч'
		},
		{
			chapterId: 'w28-chapter-2',
			chapterTitle: 'Тень за дверью',
			chapterNumber: 2,
			versionId: 'archive-2019',
			volumeTitle: 'Начало',
			bookTitle: 'Хроники Тишины',
			totalSeconds: 5400,
			sessionsCount: 19,
			formattedDuration: '1 ч 30 мин'
		},
		{
			chapterId: 'w28-chapter-3',
			chapterTitle: 'Северный ветер',
			chapterNumber: 3,
			versionId: 'default',
			volumeTitle: null,
			bookTitle: null,
			totalSeconds: 3600,
			sessionsCount: 14,
			formattedDuration: '1 ч'
		}
	];

	const DEMO_RECENT_SESSIONS: AnalyticsRecentSession[] = [
		{
			id: 'w28-session-1',
			listenedSeconds: 1620,
			formattedDuration: '27 мин',
			startedAt: '2026-12-24T09:15:00.000Z',
			chapterTitle: 'Эхо в коридоре',
			versionId: 'default',
			bookTitle: 'Хроники Тишины',
			user: 'Анна Ковалёва'
		},
		{
			id: 'w28-session-2',
			listenedSeconds: 900,
			formattedDuration: '15 мин',
			startedAt: '2026-12-23T19:40:00.000Z',
			chapterTitle: 'Тень за дверью',
			versionId: 'archive-2019',
			bookTitle: 'Хроники Тишины',
			user: 'Гость'
		},
		{
			id: 'w28-session-3',
			listenedSeconds: 240,
			formattedDuration: '4 мин',
			startedAt: '2026-12-23T12:05:00.000Z',
			chapterTitle: 'Северный ветер',
			versionId: 'default',
			bookTitle: 'Северный ветер',
			user: 'Илья Петров'
		}
	];

	const DEMO_ERROR_COUNTS: ErrorCounts = {
		open: 12,
		serverOpen: 5,
		clientOpen: 4,
		mediaOpen: 3,
		resolved: 41
	};

	function demoErrorLog(
		overrides: Partial<ErrorLogEntry> & Pick<ErrorLogEntry, 'id' | 'source' | 'message'>
	): ErrorLogEntry {
		return {
			level: 'error',
			stack: null,
			route: null,
			url: null,
			method: null,
			status: null,
			userId: null,
			userAgent: null,
			occurrences: 1,
			firstSeenAt: new Date('2026-12-20T09:00:00Z'),
			lastSeenAt: new Date('2026-12-22T11:30:00Z'),
			resolvedAt: null,
			userName: null,
			userCustomName: null,
			...overrides
		};
	}

	const DEMO_ERROR_SERVER = demoErrorLog({
		id: 'w28-error-server',
		source: 'server',
		message: 'TypeError: Cannot read properties of undefined (reading «summary»)',
		stack:
			'TypeError: Cannot read properties of undefined (reading «summary»)\n    at load (src/routes/admin/analytics/+page.server.ts:42:18)\n    at async callEventHandler (node_modules/@sveltejs/kit/src/runtime/server/respond.js:569:20)',
		route: '/admin/analytics',
		url: 'https://hedgehog-inc.localhost/admin/analytics',
		method: 'GET',
		status: 500,
		userId: 'u-101',
		userName: 'Иван Петров',
		userAgent:
			'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131 Safari/537.36',
		occurrences: 7,
		firstSeenAt: new Date('2026-12-18T10:12:00Z'),
		lastSeenAt: new Date('2026-12-24T08:45:00Z')
	});

	const DEMO_ERROR_MEDIA = demoErrorLog({
		id: 'w28-error-media',
		source: 'media',
		message: 'Файл обложки не загрузился по всем зеркалам (404)',
		route: '/books/[bookId]',
		url: '/api/media?key=books/overlord.webp',
		method: 'GET',
		status: 404,
		occurrences: 3,
		resolvedAt: new Date('2026-12-23T14:20:00Z'),
		lastSeenAt: new Date('2026-12-22T16:02:00Z')
	});

	type RecentBook = AdminHomePageData['recentBooks'][number];

	function demoBook(
		id: string,
		title: string,
		description: string | null,
		coverUrl: string | null
	): RecentBook {
		return {
			id,
			title,
			description,
			coverUrl,
			coverWidth: coverUrl ? 800 : null,
			coverHeight: coverUrl ? 1200 : null,
			blurhash: null,
			themeColor: null,
			homeImageUrl: null,
			homeVideoUrl: null,
			homeImagePortraitX: 50,
			homeImagePortraitY: 50,
			homeImageLandscapeX: 50,
			homeImageLandscapeY: 50,
			homeVideoPortraitX: 50,
			homeVideoPortraitY: 50,
			homeVideoLandscapeX: 50,
			homeVideoLandscapeY: 50,
			sortOrder: 0,
			status: 'ongoing',
			createdAt: new Date('2026-12-01T10:00:00Z'),
			updatedAt: new Date('2026-12-22T10:00:00Z')
		};
	}

	const DEMO_HOME_COUNTS = {
		books: 12,
		volumes: 28,
		chapters: 140,
		illustrations: 57,
		likes: 351,
		users: 1024,
		subscribers: 87
	};

	const DEMO_RECENT_BOOKS: RecentBook[] = [
		demoBook(
			'w28-home-book-1',
			'Хроники Тишины',
			'Город, где звук умеет помнить имена тех, кто ушёл.',
			'/img/overlord.webp'
		),
		demoBook('w28-home-book-2', 'Северный ветер', null, null)
	];
</script>

<Specimen
	file="src/lib/features/admin/ui/analytics/analytics-parts/AnalyticsSummaryCards.svelte"
	provenance="real"
	note="w28 admin-rest-analytics: шапка страницы (AnalyticsPageHeader), шесть сводных карточек и карточка Umami. demo-props: summary/revenue — mock-фикстуры; umamiHost — демо-ссылка."
>
	<StateCell state="шапка · Umami активен + 6 карточек" provenance="real">
		<div class="w-[1100px] max-w-full space-y-4">
			<AnalyticsPageHeader isUmamiConfigured={true} umamiHost="https://umami.example.test" />
			<AnalyticsSummaryCards summary={DEMO_SUMMARY} revenue={DEMO_REVENUE} />
			<AnalyticsUmamiCard isUmamiConfigured={true} umamiHost="https://umami.example.test" />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/analytics/analytics-parts/AnalyticsActivityCard.svelte"
	provenance="real"
	note="w28 admin-rest-analytics: график активности по дням (AnalyticsActivityCard) с наведением/фокусом, топ книг и глав (AnalyticsTopBooksCard / AnalyticsTopChaptersCard) и последние сессии. demo-props: 14 дней, 3 книги, 3 главы, 3 сессии — mock-фикстуры."
>
	<StateCell state="активность · часы + топы + сессии" provenance="real">
		<div class="flex w-[1100px] max-w-full flex-col gap-4">
			<AnalyticsActivityCard dailyBreakdown={DEMO_DAILY} totalSeconds={DEMO_SUMMARY.totalSeconds} />
			<div class="grid gap-4 lg:grid-cols-2">
				<AnalyticsTopBooksCard topBooks={DEMO_TOP_BOOKS} />
				<AnalyticsTopChaptersCard topChapters={DEMO_TOP_CHAPTERS} />
			</div>
			<AnalyticsRecentSessionsCard recentSessions={DEMO_RECENT_SESSIONS} />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/analytics/analytics-parts/AnalyticsRevenueCard.svelte"
	provenance="real"
	note="w28 admin-rest-analytics: доходы от ручных донатов — 4 сводных плитки, недавние донаты (AnalyticsDonationTable, вариант recent) и подпись. demo-props: 37 донатов, 4 строки — mock-фикстура; onShowAll no-op (модалка открывается на странице)."
>
	<StateCell state="доходы · 4 последних доната" provenance="real">
		<div class="w-[1100px] max-w-full">
			<AnalyticsRevenueCard revenue={DEMO_REVENUE} onShowAll={noop} />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/errors/errors-parts/ErrorsFilters.svelte"
	provenance="real"
	note="w28 admin-rest-analytics: пять карточек-счётчиков (ErrorsCountCards) и фильтры статуса/источника (ErrorsFilters). demo-props: counts — mock-фикстура, onStatusChange / onSourceChange no-op."
>
	<StateCell state="журнал ошибок · счётчики и фильтры" provenance="real">
		<div class="w-[1100px] max-w-full space-y-3">
			<ErrorsCountCards counts={DEMO_ERROR_COUNTS} />
			<ErrorsFilters status="open" source="all" onStatusChange={noop} onSourceChange={noop} />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/errors/errors-parts/ErrorLogCard.svelte"
	provenance="real"
	note="w28 admin-rest-analytics: карточка записи журнала — открытая серверная ошибка со stack trace и решённая медиа-ошибка со ссылкой на файл. demo-props: entry — mock-фикстуры; формы действий не отправляются."
>
	<StateCell state="запись · server, открыта, stack" provenance="real">
		<div class="w-[1100px] max-w-full">
			<ErrorLogCard entry={DEMO_ERROR_SERVER} />
		</div>
	</StateCell>
	<StateCell state="запись · media, решена" provenance="real">
		<div class="w-[1100px] max-w-full">
			<ErrorLogCard entry={DEMO_ERROR_MEDIA} />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/home/home-parts/HomeStatsGrid.svelte"
	provenance="real"
	note="w28 admin-rest-analytics: сетка статистики (HomeStatsGrid), быстрые действия (HomeQuickActions) и недавние книги (HomeRecentBooks). demo-props: counts и 2 книги — mock-фикстуры; ссылки разрешены через resolve."
>
	<StateCell state="статистика · 7 карточек" provenance="real">
		<div class="w-[1100px] max-w-full">
			<HomeStatsGrid counts={DEMO_HOME_COUNTS} />
		</div>
	</StateCell>
	<StateCell state="быстрые действия · 4 карточки" provenance="real">
		<div class="w-[1100px] max-w-full">
			<HomeQuickActions />
		</div>
	</StateCell>
	<StateCell state="недавние книги · 2 книги" provenance="real">
		<div class="w-[1100px] max-w-full">
			<HomeRecentBooks recentBooks={DEMO_RECENT_BOOKS} />
		</div>
	</StateCell>
</Specimen>
