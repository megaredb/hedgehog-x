import { and, desc, eq, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { db } from './db';
import { books, chapters, notifications, user, userPreferences, volumes } from './db/schema';

export const CHAPTER_NOTIFICATION_KIND = 'new_chapter';
export const NOTIFICATIONS_PAGE_SIZE = 20;

export type NotificationFilter = 'all' | 'unread' | 'read';

export interface ChapterNotification {
	id: string;
	kind: string;
	chapterId: string;
	chapterTitle: string;
	chapterNumber: number;
	volumeId: string;
	volumeTitle: string;
	bookId: string;
	bookTitle: string;
	coverUrl: string | null;
	coverBlurhash: string | null;
	href: string;
	createdAt: string;
	readAt: string | null;
}

export interface NotificationPage {
	items: ChapterNotification[];
	total: number;
	page: number;
	pageSize: number;
	hasMore: boolean;
	filter: NotificationFilter;
	unreadCount: number;
	allTotal: number;
}

function notificationHref(row: { bookId: string; volumeId: string; chapterId: string }): string {
	return (
		'/books/' +
		encodeURIComponent(row.bookId) +
		'/' +
		encodeURIComponent(row.volumeId) +
		'?chapter=' +
		encodeURIComponent(row.chapterId) +
		'&version=default'
	);
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
	const [row] = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(notifications)
		.where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
	return Number(row?.count ?? 0);
}

export async function listNotifications(
	userId: string,
	options: { page?: number; pageSize?: number; filter?: NotificationFilter } = {}
): Promise<NotificationPage> {
	const pageSize = Math.max(
		1,
		Math.min(50, Math.floor(options.pageSize ?? NOTIFICATIONS_PAGE_SIZE))
	);
	const filter: NotificationFilter =
		options.filter === 'unread' || options.filter === 'read' ? options.filter : 'all';
	const filterCondition =
		filter === 'unread'
			? isNull(notifications.readAt)
			: filter === 'read'
				? isNotNull(notifications.readAt)
				: undefined;
	const [totalRow] = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(notifications)
		.where(and(eq(notifications.userId, userId), filterCondition));
	const [allTotalRow] = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(notifications)
		.where(eq(notifications.userId, userId));
	const total = Number(totalRow?.count ?? 0);
	const allTotal = Number(allTotalRow?.count ?? 0);
	const totalPages = Math.max(1, Math.ceil(total / pageSize));
	const page = Math.max(1, Math.min(totalPages, Math.floor(options.page ?? 1)));
	const rows = await db
		.select({
			id: notifications.id,
			kind: notifications.kind,
			chapterId: notifications.chapterId,
			chapterTitle: chapters.title,
			chapterNumber: chapters.chapterNumber,
			volumeId: volumes.id,
			volumeTitle: volumes.title,
			bookId: books.id,
			bookTitle: books.title,
			volumeCoverUrl: volumes.coverUrl,
			volumeBlurhash: volumes.blurhash,
			bookCoverUrl: books.coverUrl,
			bookBlurhash: books.blurhash,
			createdAt: notifications.createdAt,
			readAt: notifications.readAt
		})
		.from(notifications)
		.innerJoin(chapters, eq(notifications.chapterId, chapters.id))
		.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
		.innerJoin(books, eq(volumes.bookId, books.id))
		.where(and(eq(notifications.userId, userId), filterCondition))
		.orderBy(desc(notifications.createdAt), desc(notifications.id))
		.limit(pageSize)
		.offset((page - 1) * pageSize);
	const unreadCount = await getUnreadNotificationCount(userId);
	return {
		items: rows.map((row) => {
			const coverUrl = row.volumeCoverUrl ?? row.bookCoverUrl ?? null;
			const coverBlurhash = row.volumeCoverUrl
				? (row.volumeBlurhash ?? row.bookBlurhash)
				: (row.bookBlurhash ?? null);
			return {
				id: row.id,
				kind: row.kind,
				chapterId: row.chapterId,
				chapterTitle: row.chapterTitle,
				chapterNumber: row.chapterNumber,
				volumeId: row.volumeId,
				volumeTitle: row.volumeTitle,
				bookId: row.bookId,
				bookTitle: row.bookTitle,
				coverUrl,
				coverBlurhash,
				href: notificationHref(row),
				createdAt: row.createdAt.toISOString(),
				readAt: row.readAt?.toISOString() ?? null
			};
		}),
		total,
		page,
		pageSize,
		hasMore: page * pageSize < total,
		filter,
		unreadCount,
		allTotal
	};
}

export async function markNotificationsRead(
	userId: string,
	options: { ids?: string[] } = {}
): Promise<number> {
	const ids = options.ids ? [...new Set(options.ids.filter(Boolean))] : null;
	if (ids && ids.length === 0) return 0;
	const updated = await db
		.update(notifications)
		.set({ readAt: new Date() })
		.where(
			and(
				eq(notifications.userId, userId),
				isNull(notifications.readAt),
				ids ? inArray(notifications.id, ids) : undefined
			)
		)
		.returning({ id: notifications.id });
	return updated.length;
}

export async function deleteNotifications(userId: string, ids: string[]): Promise<number> {
	const uniqueIds = [...new Set(ids.filter(Boolean))].slice(0, 500);
	if (uniqueIds.length === 0) return 0;
	const deleted = await db
		.delete(notifications)
		.where(and(eq(notifications.userId, userId), inArray(notifications.id, uniqueIds)))
		.returning({ id: notifications.id });
	return deleted.length;
}

export async function getChapterNotificationsEnabled(userId: string): Promise<boolean> {
	const [row] = await db
		.select({ enabled: userPreferences.chapterNotifications })
		.from(userPreferences)
		.where(eq(userPreferences.userId, userId))
		.limit(1);
	return row?.enabled ?? true;
}

export async function setChapterNotificationsEnabled(
	userId: string,
	enabled: boolean
): Promise<void> {
	await db
		.insert(userPreferences)
		.values({ userId, chapterNotifications: enabled })
		.onConflictDoUpdate({
			target: userPreferences.userId,
			set: { chapterNotifications: enabled, updatedAt: new Date() }
		});
}

/**
 * Fan out one notification per recipient for freshly public chapters. The
 * unique index makes republishing/reopening a chapter idempotent, so admins
 * cannot spam the same chapter twice.
 */
export async function notifyNewChapters(chapterIds: string[]): Promise<number> {
	const uniqueIds = [...new Set(chapterIds.filter(Boolean))].slice(0, 1000);
	if (uniqueIds.length === 0) return 0;
	const publicChapters = await db
		.select({ id: chapters.id })
		.from(chapters)
		.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
		.where(
			and(
				inArray(chapters.id, uniqueIds),
				eq(chapters.published, true),
				eq(volumes.published, true),
				isNull(chapters.parentChapterId)
			)
		)
		.limit(1000);
	if (publicChapters.length === 0) return 0;
	const recipients = await db
		.select({ userId: user.id })
		.from(user)
		.leftJoin(userPreferences, eq(userPreferences.userId, user.id))
		.where(or(isNull(userPreferences.userId), eq(userPreferences.chapterNotifications, true)))
		.limit(5000);
	if (recipients.length === 0) return 0;
	let inserted = 0;
	const values = recipients.flatMap((recipient) =>
		publicChapters.map((chapter) => ({
			userId: recipient.userId,
			kind: CHAPTER_NOTIFICATION_KIND,
			chapterId: chapter.id
		}))
	);
	for (let i = 0; i < values.length; i += 500) {
		const batch = values.slice(i, i + 500);
		const result = await db
			.insert(notifications)
			.values(batch)
			.onConflictDoNothing()
			.returning({ id: notifications.id });
		inserted += result.length;
	}
	return inserted;
}

export async function notifyNewChaptersInVolume(volumeId: string): Promise<number> {
	const rows = await db
		.select({ id: chapters.id })
		.from(chapters)
		.where(
			and(
				eq(chapters.volumeId, volumeId),
				eq(chapters.published, true),
				isNull(chapters.parentChapterId)
			)
		)
		.limit(1000);
	return notifyNewChapters(rows.map((row) => row.id));
}
