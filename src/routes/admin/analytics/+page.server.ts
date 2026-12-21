import { redirect } from '@sveltejs/kit';
import { env as publicEnv } from '$env/dynamic/public';
import { env as privateEnv } from '$env/dynamic/private';
import { db } from '$lib/server/db';
import {
	dailyListeningStats,
	listeningSessions,
	books,
	volumes,
	chapters,
	chapterLikes,
	volumeLikes
} from '$lib/server/db/schema';
import { user as userTable } from '$lib/server/db/auth.schema';
import { and, sum, count, desc, eq, isNotNull, isNull, notInArray, or, sql } from 'drizzle-orm';
import { formatListeningDuration, padDailyBreakdown } from '$lib/analytics/stats';
import { decimalHours } from '$lib/utils/format';
import { getRevenueSummary } from '$lib/server/subscriptions/reports';
import { isAdminRole } from '$lib/server/admin';
import { resolveUmamiHosts } from '$lib/utils/umami';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, request, url }) => {
	if (!locals.user) {
		throw redirect(303, '/auth?from=/admin/analytics');
	}

	if (!isAdminRole(locals.user.role)) {
		return {
			notAdmin: true,
			summary: {
				totalHours: 0,
				totalSeconds: 0,
				totalSessions: 0,
				uniqueListeners: 0,
				likes: 0,
				formattedTotalTime: formatListeningDuration(0).formatted
			},
			dailyBreakdown: [],
			revenue: {
				totalRub: 0,
				donationsCount: 0,
				donors: 0,
				lastDonationAt: null,
				last30Rub: 0,
				last30Count: 0,
				recent: []
			},
			topBooks: [],
			topChapters: [],
			recentSessions: [],
			isUmamiConfigured: false,
			umamiHost: ''
		};
	}

	const excludedAuthorIds = (
		await db
			.select({ id: userTable.id })
			.from(userTable)
			.where(and(eq(userTable.role, 'author'), eq(userTable.includeInStats, false)))
	).map((row) => row.id);
	const visibleDaily =
		excludedAuthorIds.length > 0
			? or(
					isNull(dailyListeningStats.userId),
					notInArray(dailyListeningStats.userId, excludedAuthorIds)
				)
			: undefined;
	const visibleSessions =
		excludedAuthorIds.length > 0
			? or(
					isNull(listeningSessions.userId),
					notInArray(listeningSessions.userId, excludedAuthorIds)
				)
			: undefined;

	const [
		[totals],
		[uniqueListenersCount],
		dailyRows,
		topBooksRows,
		topChaptersRows,
		recentSessionRows,
		revenue,
		[chapterLikesC],
		[volumeLikesC]
	] = await Promise.all([
		db
			.select({
				totalSeconds: sum(dailyListeningStats.totalSeconds),
				totalSessions: sum(dailyListeningStats.sessionsCount)
			})
			.from(dailyListeningStats)
			.where(visibleDaily),
		db
			.select({
				count: count(sql`DISTINCT ${listeningSessions.userId}`)
			})
			.from(listeningSessions)
			.where(and(isNotNull(listeningSessions.userId), visibleSessions)),
		db
			.select({
				date: dailyListeningStats.date,
				totalSeconds: sum(dailyListeningStats.totalSeconds),
				sessionsCount: sum(dailyListeningStats.sessionsCount)
			})
			.from(dailyListeningStats)
			.where(visibleDaily)
			.groupBy(dailyListeningStats.date)
			.orderBy(desc(dailyListeningStats.date))
			.limit(30),
		db
			.select({
				bookId: books.id,
				title: books.title,
				coverUrl: books.coverUrl,
				totalSeconds: sum(dailyListeningStats.totalSeconds),
				sessionsCount: sum(dailyListeningStats.sessionsCount)
			})
			.from(dailyListeningStats)
			.where(visibleDaily)
			.innerJoin(books, eq(dailyListeningStats.bookId, books.id))
			.groupBy(books.id, books.title, books.coverUrl)
			.orderBy(desc(sum(dailyListeningStats.totalSeconds)))
			.limit(5),
		db
			.select({
				chapterId: chapters.id,
				chapterTitle: chapters.title,
				chapterNumber: chapters.chapterNumber,
				versionId: dailyListeningStats.versionId,
				volumeTitle: volumes.title,
				bookTitle: books.title,
				totalSeconds: sum(dailyListeningStats.totalSeconds),
				sessionsCount: sum(dailyListeningStats.sessionsCount)
			})
			.from(dailyListeningStats)
			.where(visibleDaily)
			.innerJoin(chapters, eq(dailyListeningStats.chapterId, chapters.id))
			.leftJoin(volumes, eq(chapters.volumeId, volumes.id))
			.leftJoin(books, eq(volumes.bookId, books.id))
			.groupBy(
				chapters.id,
				chapters.title,
				chapters.chapterNumber,
				dailyListeningStats.versionId,
				volumes.title,
				books.title
			)
			.orderBy(desc(sum(dailyListeningStats.totalSeconds)))
			.limit(5),
		db
			.select({
				id: listeningSessions.id,
				listenedSeconds: listeningSessions.listenedSeconds,
				startedAt: listeningSessions.startedAt,
				chapterTitle: chapters.title,
				versionId: listeningSessions.versionId,
				bookTitle: books.title,
				userName: userTable.name
			})
			.from(listeningSessions)
			.leftJoin(chapters, eq(listeningSessions.chapterId, chapters.id))
			.leftJoin(books, eq(listeningSessions.bookId, books.id))
			.leftJoin(userTable, eq(listeningSessions.userId, userTable.id))
			.where(visibleSessions)
			.orderBy(desc(listeningSessions.startedAt))
			.limit(10),
		getRevenueSummary(),
		db.select({ count: count() }).from(chapterLikes),
		db.select({ count: count() }).from(volumeLikes)
	]);

	const totalSeconds = Number(totals?.totalSeconds) || 0;
	const totalSessions = Number(totals?.totalSessions) || 0;
	const totalHours = decimalHours(totalSeconds);
	const uniqueListeners = Number(uniqueListenersCount?.count) || 0;
	const likes = Number(chapterLikesC?.count ?? 0) + Number(volumeLikesC?.count ?? 0);
	const formattedTotalTime = formatListeningDuration(totalSeconds).formatted;

	const dailyBreakdown = padDailyBreakdown(
		dailyRows.map((row) => ({
			date: row.date,
			totalSeconds: Number(row.totalSeconds) || 0,
			sessionsCount: Number(row.sessionsCount) || 0
		})),
		30
	);

	const topBooks = topBooksRows.map((b) => {
		const secs = Number(b.totalSeconds) || 0;
		return {
			bookId: b.bookId,
			title: b.title,
			coverUrl: b.coverUrl,
			totalSeconds: secs,
			sessionsCount: Number(b.sessionsCount) || 0,
			hours: decimalHours(secs),
			formattedDuration: formatListeningDuration(secs).formatted
		};
	});

	const topChapters = topChaptersRows.map((ch) => {
		const secs = Number(ch.totalSeconds) || 0;
		return {
			chapterId: ch.chapterId,
			chapterTitle: ch.chapterTitle,
			chapterNumber: ch.chapterNumber,
			versionId: ch.versionId,
			volumeTitle: ch.volumeTitle,
			bookTitle: ch.bookTitle,
			totalSeconds: secs,
			sessionsCount: Number(ch.sessionsCount) || 0,
			formattedDuration: formatListeningDuration(secs).formatted
		};
	});

	const recentSessions = recentSessionRows.map((s) => ({
		id: s.id,
		listenedSeconds: s.listenedSeconds,
		formattedDuration: formatListeningDuration(s.listenedSeconds).formatted,
		startedAt: s.startedAt?.toISOString() ?? new Date().toISOString(),
		chapterTitle: s.chapterTitle ?? 'Неизвестная глава',
		versionId: s.versionId,
		bookTitle: s.bookTitle ?? 'Неизвестная книга',
		user: s.userName || 'Гость'
	}));

	const isUmamiConfigured = Boolean(
		publicEnv.PUBLIC_UMAMI_WEBSITE_ID ||
		privateEnv.UMAMI_WEBSITE_ID ||
		process.env.PUBLIC_UMAMI_WEBSITE_ID ||
		process.env.UMAMI_WEBSITE_ID
	);

	const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
	const requestHostname = (forwardedHost || request.headers.get('host') || url.hostname).split(
		':'
	)[0];
	const { primary: umamiHost } = resolveUmamiHosts({
		primaryHost:
			publicEnv.PUBLIC_UMAMI_HOST ||
			privateEnv.UMAMI_HOST ||
			process.env.PUBLIC_UMAMI_HOST ||
			process.env.UMAMI_HOST,
		ruHost:
			publicEnv.PUBLIC_UMAMI_HOST_RU ||
			privateEnv.UMAMI_HOST_RU ||
			process.env.PUBLIC_UMAMI_HOST_RU ||
			process.env.UMAMI_HOST_RU,
		hostname: requestHostname
	});

	return {
		notAdmin: false,
		summary: {
			totalHours,
			totalSeconds,
			totalSessions,
			uniqueListeners,
			likes,
			formattedTotalTime
		},
		dailyBreakdown,
		revenue,
		topBooks,
		topChapters,
		recentSessions,
		isUmamiConfigured,
		umamiHost
	};
};
