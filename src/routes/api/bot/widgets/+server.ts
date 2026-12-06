import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { timingSafeEqual } from 'node:crypto';
import { and, count, countDistinct, desc, eq, gte, isNull, sum } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { account, user as userTable } from '$lib/server/db/auth.schema';
import {
	books,
	broadcastListeners,
	broadcasts,
	chapters,
	dailyListeningStats,
	listeningSessions,
	volumes
} from '$lib/server/db/schema';
import { formatListeningDuration } from '$lib/analytics/stats';
import type { RequestHandler } from './$types';

function secureEquals(left: string, right: string): boolean {
	const a = Buffer.from(left);
	const b = Buffer.from(right);
	return a.length === b.length && timingSafeEqual(a, b);
}

function siteBase(): string {
	const raw = env.PUBLIC_SITE_URL || env.BETTER_AUTH_URL || 'https://ru.hedgehog-inc.one';
	return raw.replace(/\/+$/, '');
}

function dateKey(date: Date): string {
	return date.toISOString().slice(0, 10);
}

function mondayUtc(now: Date): Date {
	const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
	const delta = (start.getUTCDay() + 6) % 7;
	start.setUTCDate(start.getUTCDate() - delta);
	return start;
}

function personName(row: { name: string; customName: string | null }): string {
	return (row.customName || row.name || 'Слушатель').trim();
}

async function loadEvent(siteUrl: string) {
	const rows = await db
		.select({
			id: broadcasts.id,
			title: broadcasts.title,
			scheduledStartAt: broadcasts.scheduledStartAt,
			startedAt: broadcasts.startedAt,
			endedAt: broadcasts.endedAt,
			publishedAt: broadcasts.publishedAt,
			chapterNumber: chapters.chapterNumber,
			chapterTitle: chapters.title,
			volumeNumber: volumes.volumeNumber,
			bookTitle: books.title
		})
		.from(broadcasts)
		.innerJoin(chapters, eq(chapters.id, broadcasts.chapterId))
		.innerJoin(volumes, eq(volumes.id, chapters.volumeId))
		.innerJoin(books, eq(books.id, volumes.bookId))
		.orderBy(desc(broadcasts.scheduledStartAt))
		.limit(20);

	const now = Date.now();
	const live = rows.find((row) => row.startedAt && !row.endedAt) ?? null;
	const upcoming =
		rows
			.filter((row) => !row.startedAt && row.scheduledStartAt.getTime() > now)
			.sort((a, b) => a.scheduledStartAt.getTime() - b.scheduledStartAt.getTime())[0] ?? null;
	const replay =
		rows
			.filter((row) => row.endedAt && row.publishedAt)
			.sort((a, b) => (b.endedAt?.getTime() ?? 0) - (a.endedAt?.getTime() ?? 0))[0] ?? null;
	const selected = live ?? upcoming ?? replay ?? rows[0] ?? null;

	if (!selected) {
		return {
			status: 'none',
			title: 'Новый эфир скоро',
			subtitle: 'Следите за расписанием трансляций на сайте HEDGEHOG.INC.',
			startAt: now,
			participants: 0,
			url: siteUrl + '/broadcasts',
			bookTitle: '',
			chapterTitle: ''
		};
	}

	const status = live ? 'live' : upcoming ? 'upcoming' : replay ? 'replay' : 'none';
	let participants = 0;
	if (status === 'live' || status === 'upcoming') {
		const [countRow] = await db
			.select({ value: count() })
			.from(broadcastListeners)
			.where(
				and(eq(broadcastListeners.broadcastId, selected.id), isNull(broadcastListeners.leftAt))
			);
		participants = Number(countRow?.value ?? 0);
	}

	const volumeLabel = selected.volumeNumber ? 'Том ' + selected.volumeNumber : '';
	const heading =
		'Слушаем вместе: ' + selected.bookTitle + (volumeLabel ? ' · ' + volumeLabel : '');
	const chapterLabel = 'глава ' + selected.chapterNumber;
	const subtitle =
		status === 'live'
			? 'Идёт сейчас · ' + chapterLabel + ' · обсуждение в чате'
			: status === 'upcoming'
				? 'Старт ' + chapterLabel + ' одновременно · обсуждение в чате'
				: 'Запись эфира · ' + chapterLabel + ' · обсуждение в чате';
	const startAt =
		status === 'live'
			? (selected.startedAt ?? selected.scheduledStartAt).getTime()
			: status === 'replay'
				? (selected.endedAt ?? selected.scheduledStartAt).getTime()
				: selected.scheduledStartAt.getTime();

	return {
		status,
		title: heading,
		subtitle,
		startAt,
		participants,
		url: siteUrl + '/broadcasts/' + selected.id,
		bookTitle: selected.bookTitle,
		chapterTitle: selected.chapterTitle
	};
}

async function loadProgress(userId: string, now: Date) {
	const [totals] = await db
		.select({
			totalSeconds: sum(listeningSessions.listenedSeconds),
			bookCount: countDistinct(listeningSessions.bookId)
		})
		.from(listeningSessions)
		.where(eq(listeningSessions.userId, userId));
	const totalSeconds = Number(totals?.totalSeconds ?? 0);

	const dayRows = await db
		.select({
			date: dailyListeningStats.date,
			seconds: sum(dailyListeningStats.totalSeconds)
		})
		.from(dailyListeningStats)
		.where(eq(dailyListeningStats.userId, userId))
		.groupBy(dailyListeningStats.date)
		.orderBy(desc(dailyListeningStats.date))
		.limit(400);

	const activeDates = new Set(
		dayRows.filter((row) => Number(row.seconds ?? 0) > 0).map((row) => row.date)
	);
	const today = dateKey(now);
	const yesterday = dateKey(new Date(now.getTime() - 86_400_000));
	let streak = 0;
	let cursor = activeDates.has(today) ? today : activeDates.has(yesterday) ? yesterday : null;
	while (cursor && activeDates.has(cursor)) {
		streak += 1;
		const previous = new Date(cursor + 'T00:00:00.000Z');
		previous.setUTCDate(previous.getUTCDate() - 1);
		cursor = dateKey(previous);
	}

	const weekStart = mondayUtc(now);
	const weekDates = Array.from({ length: 7 }, (_, index) => {
		const date = new Date(weekStart);
		date.setUTCDate(weekStart.getUTCDate() + index);
		return dateKey(date);
	});
	const week = weekDates.map((date, index) => ({
		date,
		label: ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'][index],
		active: activeDates.has(date),
		today: date === today
	}));

	const weeklyRowsRaw = await db
		.select({
			userId: listeningSessions.userId,
			seconds: sum(listeningSessions.listenedSeconds),
			name: userTable.name,
			customName: userTable.customName
		})
		.from(listeningSessions)
		.innerJoin(userTable, eq(userTable.id, listeningSessions.userId))
		.where(and(gte(listeningSessions.startedAt, weekStart), eq(userTable.includeInStats, true)))
		.groupBy(listeningSessions.userId, userTable.name, userTable.customName)
		.orderBy(desc(sum(listeningSessions.listenedSeconds)))
		.limit(50);
	const weeklyRows = weeklyRowsRaw.filter((row) => row.userId !== null);

	const leaders = weeklyRows.slice(0, 3).map((row, index) => ({
		rank: index + 1,
		name: personName(row),
		seconds: Number(row.seconds ?? 0),
		hours: formatListeningDuration(Number(row.seconds ?? 0)).formatted,
		isMe: row.userId === userId,
		book: ''
	}));

	const meIndex = weeklyRows.findIndex((row) => row.userId === userId);
	const myWeeklySeconds = meIndex >= 0 ? Number(weeklyRows[meIndex].seconds ?? 0) : 0;
	const topPercent =
		meIndex >= 0
			? Math.max(1, Math.ceil(((meIndex + 1) / Math.max(weeklyRows.length, 1)) * 100))
			: 100;

	const topBooksByLeader = await Promise.all(
		leaders.map(async (leader) => {
			const row = weeklyRows.find((candidate) => personName(candidate) === leader.name);
			if (!row) return leader;
			const [bookRow] = await db
				.select({ title: books.title })
				.from(listeningSessions)
				.innerJoin(books, eq(books.id, listeningSessions.bookId))
				.where(
					and(
						eq(listeningSessions.userId, row.userId!),
						gte(listeningSessions.startedAt, weekStart)
					)
				)
				.groupBy(books.title)
				.orderBy(desc(sum(listeningSessions.listenedSeconds)))
				.limit(1);
			return { ...leader, book: bookRow?.title ?? 'HEDGEHOG.INC' };
		})
	);

	if (!topBooksByLeader.some((leader) => leader.isMe) && topBooksByLeader.length > 0) {
		const [myBook] = await db
			.select({ title: books.title })
			.from(listeningSessions)
			.innerJoin(books, eq(books.id, listeningSessions.bookId))
			.where(and(eq(listeningSessions.userId, userId), gte(listeningSessions.startedAt, weekStart)))
			.groupBy(books.title)
			.orderBy(desc(sum(listeningSessions.listenedSeconds)))
			.limit(1);
		const me = {
			rank: topBooksByLeader.length,
			name: 'Вы',
			seconds: myWeeklySeconds,
			hours: formatListeningDuration(myWeeklySeconds).formatted,
			isMe: true,
			book: myBook?.title ?? 'HEDGEHOG.INC'
		};
		if (topBooksByLeader.length < 3) topBooksByLeader.push(me);
		else topBooksByLeader[2] = me;
	}

	return {
		streak,
		totalSeconds,
		totalLabel: formatListeningDuration(totalSeconds).formatted,
		books: Number(totals?.bookCount ?? 0),
		topPercent,
		topLabel: weeklyRows.length >= 3 ? 'Топ ' + topPercent + '%' : 'Новичок',
		week,
		leaders: topBooksByLeader
	};
}

export const GET: RequestHandler = async ({ request, url }) => {
	const expected = env.WIDGETS_API_TOKEN?.trim() ?? '';
	const provided =
		request.headers
			.get('authorization')
			?.replace(/^Bearer\s+/i, '')
			.trim() ?? '';
	if (!expected || !provided || !secureEquals(provided, expected)) {
		return json({ error: 'unauthorized' }, { status: 401 });
	}

	const telegramId = (url.searchParams.get('telegram_id') ?? '').trim();
	if (!/^\d{1,20}$/.test(telegramId)) {
		return json({ error: 'invalid_telegram_id' }, { status: 400 });
	}

	const [accountRow] = await db
		.select({ userId: account.userId })
		.from(account)
		.where(and(eq(account.providerId, 'telegram-oidc'), eq(account.accountId, telegramId)))
		.limit(1);
	if (!accountRow) {
		return json({ error: 'user_not_found' }, { status: 404 });
	}

	const [userRow] = await db
		.select({
			id: userTable.id,
			name: userTable.name,
			customName: userTable.customName
		})
		.from(userTable)
		.where(eq(userTable.id, accountRow.userId))
		.limit(1);
	if (!userRow) {
		return json({ error: 'user_not_found' }, { status: 404 });
	}

	const now = new Date();
	const base = siteBase();
	const [event, progress] = await Promise.all([
		loadEvent(base),
		loadProgress(accountRow.userId, now)
	]);

	return json(
		{
			ok: true,
			user: { id: userRow.id, name: personName(userRow) },
			siteUrl: base,
			event,
			progress
		},
		{ headers: { 'cache-control': 'no-store' } }
	);
};
