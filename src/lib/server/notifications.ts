import { randomUUID } from 'node:crypto';
import {
	and,
	asc,
	desc,
	eq,
	gte,
	ilike,
	inArray,
	isNotNull,
	isNull,
	lte,
	or,
	sql,
	type SQL
} from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	books,
	chapters,
	notifications,
	subscriptionSources,
	subscriptions,
	telegramDeliveries,
	user,
	userPreferences,
	volumes
} from '$lib/server/db';
import {
	BROADCAST_NOTIFICATION_KINDS,
	IMPORTANT_NOTIFICATION_KINDS,
	PROPOSAL_NOTIFICATION_KIND,
	isImportantNotificationKind,
	isNotificationKind,
	notificationKindLabel,
	type ImportantNotificationKind,
	type NotificationCategory,
	type NotificationKind
} from '$lib/entities/notification';
import { getImportantNotificationExample } from '$lib/entities/notification';
import { stripChapterNumberPrefix } from '$lib/shared/lib/utils';
import { isNotificationAudience, type NotificationAudience } from '$lib/entities/notification';
import { getSubscriptionSummaries } from '$lib/server/subscriptions/entitlement';
import { dispatchPushNotifications } from '$lib/server/push';
import {
	enqueueTelegramNotifications,
	scheduleTelegramMessageDeletions,
	type TelegramMessageDeletionTarget,
	type TelegramNotificationInput
} from '$lib/server/telegram-notifications';
import { formatDuration, formatMoscowDateTime } from '$lib/shared/lib/utils';
import { createLogger } from '$lib/shared/lib/logger';
import type { NotificationPreferences, UserNotification } from '$lib/shared/types';
import {
	SUBSCRIPTION_EXPIRY_AFTER_WINDOW_DAYS,
	SUBSCRIPTION_EXPIRY_NOTICE_DAYS,
	resolveSubscriptionExpiryNotice,
	type SubscriptionExpiryNotice
} from '$lib/server/subscriptions/expiry-notice';

const log = createLogger('Notifications');

export const CHAPTER_NOTIFICATION_KIND = 'new_chapter';
export const NOTIFICATIONS_PAGE_SIZE = 20;

export type NotificationFilter = 'all' | 'unread' | 'read';

export type { UserNotification } from '$lib/shared/types';

/** @deprecated use UserNotification */
export type ChapterNotification = UserNotification;

export interface NotificationPage {
	items: UserNotification[];
	total: number;
	page: number;
	pageSize: number;
	hasMore: boolean;
	filter: NotificationFilter;
	category: NotificationCategory | null;
	importantKind: ImportantNotificationKind | null;
	unreadCount: number;
	allTotal: number;
	updatesTotal: number;
	importantTotal: number;
	paymentTotal: number;
	systemTotal: number;
	updatesUnread: number;
	importantUnread: number;
	paymentUnread: number;
	systemUnread: number;
	proposalsTotal: number;
	broadcastsTotal: number;
	proposalsUnread: number;
	broadcastsUnread: number;
}

export interface NotificationCampaignRow {
	dedupeKey: string;
	kind: string;
	kindLabel: string;
	title: string;
	body: string | null;
	href: string | null;
	imageUrl: string | null;
	total: number;
	read: number;
	createdAt: string;
}

export interface NotificationCampaignInput {
	kind: NotificationKind;
	title: string;
	body: string | null;
	href: string | null;
	imageUrl: string | null;
	dedupeKey: string;
	recipientIds?: string[];
	/** Optional explicit preference gate instead of the default mapping for the kind. */
	preferenceField?: 'leaderboardNotifications';
}

export interface NotificationExampleResult {
	inserted: number;
	chapterId?: string;
	chapterTitle?: string;
}

export type { NotificationPreferences } from '$lib/shared/types';

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
	chapterNotifications: true,
	paymentNotifications: true,
	subscriptionExpiryNotifications: true,
	systemNotifications: true,
	leaderboardNotifications: true,
	proposalNotifications: true,
	broadcastOfficialNotifications: true,
	broadcastCommunityNotifications: true,
	telegramNotifications: false,
	telegramQuiet: false
};

export type NotificationPreferencesPatch = Partial<NotificationPreferences>;

export interface NotificationAudienceCounts {
	all: number;
	premium: number;
	lifetime: number;
	none: number;
}

type NotificationAudienceCategory = 'premium' | 'lifetime' | 'none';

function audienceCategory(
	summary: { active: boolean; isLifetime: boolean } | undefined
): NotificationAudienceCategory {
	if (!summary?.active) return 'none';
	return summary.isLifetime ? 'lifetime' : 'premium';
}

async function getAllUserIds(): Promise<string[]> {
	const rows = await db.select({ id: user.id }).from(user).orderBy(asc(user.id));
	return rows.map((row) => row.id);
}

export async function getNotificationAudienceCounts(
	now = new Date()
): Promise<NotificationAudienceCounts> {
	const userIds = await getAllUserIds();
	const summaries = await getSubscriptionSummaries(userIds, now);
	const counts: NotificationAudienceCounts = {
		all: userIds.length,
		premium: 0,
		lifetime: 0,
		none: 0
	};
	for (const id of userIds) counts[audienceCategory(summaries.get(id))]++;
	return counts;
}

export async function resolveNotificationAudience(
	audience: NotificationAudience,
	selfUserId: string,
	now = new Date()
): Promise<string[]> {
	if (!isNotificationAudience(audience)) return [];
	if (audience === 'self') return [selfUserId];
	if (audience === 'all') return getAllUserIds();
	const userIds = await getAllUserIds();
	const summaries = await getSubscriptionSummaries(userIds, now);
	return userIds.filter((id) => audienceCategory(summaries.get(id)) === audience);
}

export async function getNotificationPreferences(userId: string): Promise<NotificationPreferences> {
	const [row] = await db
		.select({
			chapterNotifications: userPreferences.chapterNotifications,
			paymentNotifications: userPreferences.paymentNotifications,
			subscriptionExpiryNotifications: userPreferences.subscriptionExpiryNotifications,
			systemNotifications: userPreferences.systemNotifications,
			leaderboardNotifications: userPreferences.leaderboardNotifications,
			proposalNotifications: userPreferences.proposalNotifications,
			broadcastOfficialNotifications: userPreferences.broadcastOfficialNotifications,
			broadcastCommunityNotifications: userPreferences.broadcastCommunityNotifications,
			telegramNotifications: userPreferences.telegramNotifications,
			telegramQuiet: userPreferences.telegramQuiet
		})
		.from(userPreferences)
		.where(eq(userPreferences.userId, userId))
		.limit(1);
	return { ...DEFAULT_NOTIFICATION_PREFERENCES, ...(row ?? {}) };
}

export async function setNotificationPreferences(
	userId: string,
	patch: NotificationPreferencesPatch
): Promise<NotificationPreferences> {
	const [existing] = await db
		.select({ fieldTimestamps: userPreferences.fieldTimestamps })
		.from(userPreferences)
		.where(eq(userPreferences.userId, userId))
		.limit(1);
	const now = Date.now();
	const fieldTimestamps: Record<string, number> = { ...(existing?.fieldTimestamps ?? {}) };
	for (const key of Object.keys(patch) as Array<keyof NotificationPreferences>) {
		if (typeof patch[key] === 'boolean') fieldTimestamps[key] = now;
	}
	const next = { ...(await getNotificationPreferences(userId)), ...patch };
	await db
		.insert(userPreferences)
		.values({ userId, ...next, fieldTimestamps })
		.onConflictDoUpdate({
			target: userPreferences.userId,
			set: { ...next, fieldTimestamps, updatedAt: new Date(now) }
		});
	return next;
}

export function notificationHref(row: {
	bookId: string | null;
	volumeId: string | null;
	chapterId: string | null;
}): string | null {
	if (!row.bookId || !row.volumeId || !row.chapterId) return null;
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

/** Share-style `?ch=` link: opens the needed chapter and starts playback. */
export function notificationListenHref(row: {
	bookId: string | null;
	volumeId: string | null;
	chapterId: string | null;
}): string | null {
	if (!row.bookId || !row.volumeId || !row.chapterId) return null;
	return (
		'/books/' +
		encodeURIComponent(row.bookId) +
		'/' +
		encodeURIComponent(row.volumeId) +
		'?ch=' +
		encodeURIComponent(row.chapterId)
	);
}

function countByKind(counts: Map<string, number>, kind: string): number {
	return counts.get(kind) ?? 0;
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
	options: {
		page?: number;
		pageSize?: number;
		filter?: NotificationFilter;
		category?: NotificationCategory;
		importantKind?: ImportantNotificationKind;
	} = {}
): Promise<NotificationPage> {
	const pageSize = Math.max(
		1,
		Math.min(50, Math.floor(options.pageSize ?? NOTIFICATIONS_PAGE_SIZE))
	);
	const filter: NotificationFilter =
		options.filter === 'unread' || options.filter === 'read' ? options.filter : 'all';
	const category: NotificationCategory | null =
		options.category === 'updates' ||
		options.category === 'broadcasts' ||
		options.category === 'proposals' ||
		options.category === 'important'
			? options.category
			: null;
	const importantKind: ImportantNotificationKind | null =
		category === 'important' && isImportantNotificationKind(options.importantKind)
			? options.importantKind
			: category === 'important'
				? 'payment'
				: null;
	const filterCondition =
		filter === 'unread'
			? isNull(notifications.readAt)
			: filter === 'read'
				? isNotNull(notifications.readAt)
				: undefined;
	const categoryCondition =
		category === 'updates'
			? eq(notifications.kind, CHAPTER_NOTIFICATION_KIND)
			: category === 'broadcasts'
				? inArray(notifications.kind, [...BROADCAST_NOTIFICATION_KINDS])
				: category === 'proposals'
					? eq(notifications.kind, PROPOSAL_NOTIFICATION_KIND)
					: category === 'important'
						? inArray(notifications.kind, [...IMPORTANT_NOTIFICATION_KINDS])
						: undefined;
	const kindCondition = importantKind ? eq(notifications.kind, importantKind) : undefined;

	const [totalRow] = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(notifications)
		.where(
			and(eq(notifications.userId, userId), filterCondition, categoryCondition, kindCondition)
		);
	const countRows = await db
		.select({
			kind: notifications.kind,
			count: sql<number>`count(*)::int`,
			unread: sql<number>`count(*) filter (where ${notifications.readAt} is null)::int`
		})
		.from(notifications)
		.where(eq(notifications.userId, userId))
		.groupBy(notifications.kind);
	const counts = new Map(countRows.map((row) => [row.kind, Number(row.count)]));
	const unreadCounts = new Map(countRows.map((row) => [row.kind, Number(row.unread)]));
	const total = Number(totalRow?.count ?? 0);
	const updatesTotal = countByKind(counts, 'new_chapter');
	const paymentTotal = countByKind(counts, 'payment');
	const systemTotal = countByKind(counts, 'system');
	const importantTotal = paymentTotal + systemTotal;
	const proposalsTotal = countByKind(counts, PROPOSAL_NOTIFICATION_KIND);
	const broadcastsTotal = BROADCAST_NOTIFICATION_KINDS.reduce(
		(sum, kind) => sum + countByKind(counts, kind),
		0
	);
	const allTotal = [...counts.values()].reduce((sum, count) => sum + count, 0);
	const updatesUnread = countByKind(unreadCounts, 'new_chapter');
	const paymentUnread = countByKind(unreadCounts, 'payment');
	const systemUnread = countByKind(unreadCounts, 'system');
	const importantUnread = paymentUnread + systemUnread;
	const proposalsUnread = countByKind(unreadCounts, PROPOSAL_NOTIFICATION_KIND);
	const broadcastsUnread = BROADCAST_NOTIFICATION_KINDS.reduce(
		(sum, kind) => sum + countByKind(unreadCounts, kind),
		0
	);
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
			title: notifications.title,
			body: notifications.body,
			href: notifications.href,
			imageUrl: notifications.imageUrl,
			volumeCoverUrl: volumes.coverUrl,
			volumeBlurhash: volumes.blurhash,
			bookCoverUrl: books.coverUrl,
			bookBlurhash: books.blurhash,
			createdAt: notifications.createdAt,
			readAt: notifications.readAt
		})
		.from(notifications)
		.leftJoin(chapters, eq(notifications.chapterId, chapters.id))
		.leftJoin(volumes, eq(chapters.volumeId, volumes.id))
		.leftJoin(books, eq(volumes.bookId, books.id))
		.where(and(eq(notifications.userId, userId), filterCondition, categoryCondition, kindCondition))
		.orderBy(desc(notifications.createdAt), desc(notifications.id))
		.limit(pageSize)
		.offset((page - 1) * pageSize);
	const unreadCount = await getUnreadNotificationCount(userId);
	return {
		items: rows.map((row) => {
			const externalHref = row.kind === 'new_chapter' ? notificationHref(row) : row.href;
			const coverUrl = row.imageUrl ?? row.volumeCoverUrl ?? row.bookCoverUrl ?? null;
			const coverBlurhash = row.imageUrl
				? null
				: row.volumeCoverUrl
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
				title: row.title,
				body: row.body,
				href: externalHref ?? null,
				imageUrl: row.imageUrl,
				coverUrl,
				coverBlurhash,
				createdAt: row.createdAt.toISOString(),
				readAt: row.readAt?.toISOString() ?? null
			};
		}),
		total,
		page,
		pageSize,
		hasMore: page * pageSize < total,
		filter,
		category,
		importantKind,
		unreadCount,
		allTotal,
		updatesTotal,
		importantTotal,
		paymentTotal,
		systemTotal,
		updatesUnread,
		importantUnread,
		paymentUnread,
		systemUnread,
		proposalsTotal,
		broadcastsTotal,
		proposalsUnread,
		broadcastsUnread
	};
}

export type NotificationReadSelection = { ids: string[] } | { all: true };

export async function markNotificationsRead(
	userId: string,
	selection: NotificationReadSelection
): Promise<number> {
	const ids = 'all' in selection ? null : [...new Set(selection.ids.filter(Boolean))];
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
	return (await getNotificationPreferences(userId)).chapterNotifications;
}

export async function setChapterNotificationsEnabled(
	userId: string,
	enabled: boolean
): Promise<void> {
	await setNotificationPreferences(userId, { chapterNotifications: enabled });
}

/**
 * Fan out one notification per recipient for freshly public chapters. The
 * unique indexes make republishing/reopening a chapter idempotent, so admins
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
		.where(or(isNull(userPreferences.userId), eq(userPreferences.chapterNotifications, true)));
	if (recipients.length === 0) return 0;
	let inserted = 0;
	// Work one chapter at a time. Previously recipients × chapters produced up to
	// 5 million objects in one flatMap; this loop keeps memory bounded regardless
	// of how many users/chapters are published together.
	for (const chapter of publicChapters) {
		const values = recipients.map((recipient) => ({
			userId: recipient.userId,
			kind: CHAPTER_NOTIFICATION_KIND,
			chapterId: chapter.id,
			dedupeKey: CHAPTER_NOTIFICATION_KIND + ':' + chapter.id
		}));
		const insertedPairs: Array<{
			notificationId: string;
			userId: string;
			chapterId: string | null;
		}> = [];
		for (let i = 0; i < values.length; i += 500) {
			const batch = values.slice(i, i + 500);
			const result = await db.insert(notifications).values(batch).onConflictDoNothing().returning({
				id: notifications.id,
				userId: notifications.userId,
				chapterId: notifications.chapterId
			});
			inserted += result.length;
			for (const row of result)
				insertedPairs.push({
					notificationId: row.id,
					userId: row.userId,
					chapterId: row.chapterId
				});
		}
		if (insertedPairs.length > 0) await dispatchChapterPushNotifications(insertedPairs);
	}
	return inserted;
}

async function dispatchChapterPushNotifications(
	pairs: Array<{ notificationId: string; userId: string; chapterId: string | null }>
): Promise<void> {
	try {
		const validPairs = pairs.filter(
			(pair): pair is { notificationId: string; userId: string; chapterId: string } =>
				Boolean(pair.chapterId)
		);
		if (validPairs.length === 0) return;
		const infoRows = await db
			.select({
				id: chapters.id,
				title: chapters.title,
				chapterNumber: chapters.chapterNumber,
				bookId: books.id,
				bookTitle: books.title,
				bookCoverUrl: books.coverUrl,
				volumeId: volumes.id,
				volumeTitle: volumes.title,
				volumeCoverUrl: volumes.coverUrl
			})
			.from(chapters)
			.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
			.innerJoin(books, eq(volumes.bookId, books.id))
			.where(inArray(chapters.id, [...new Set(validPairs.map((pair) => pair.chapterId))]))
			.limit(1000);
		const byId = new Map(infoRows.map((row) => [row.id, row]));
		const items = validPairs.flatMap((pair) => {
			const row = byId.get(pair.chapterId);
			if (!row) return [];
			const chapterTitle = stripChapterNumberPrefix(row.title, row.chapterNumber);
			return [
				{
					userId: pair.userId,
					notificationId: pair.notificationId,
					title: chapterTitle
						? 'Новая глава — ' + chapterTitle
						: 'Новая глава: Глава ' + row.chapterNumber,
					body: row.bookTitle + ' · ' + row.volumeTitle,
					url: notificationHref({ ...row, chapterId: pair.chapterId }) ?? '/notifications',
					tag: 'chapter-' + pair.chapterId,
					icon: row.volumeCoverUrl ?? row.bookCoverUrl ?? null
				}
			];
		});
		if (items.length > 0) await dispatchPushNotifications(items);
		const telegramItems: TelegramNotificationInput[] = validPairs.flatMap((pair) => {
			const row = byId.get(pair.chapterId);
			if (!row) return [];
			const chapterTitle = stripChapterNumberPrefix(row.title, row.chapterNumber);
			return [
				{
					notificationId: pair.notificationId,
					userId: pair.userId,
					kind: CHAPTER_NOTIFICATION_KIND,
					title: chapterTitle
						? 'Новая глава — ' + chapterTitle
						: 'Новая глава: Глава ' + row.chapterNumber,
					body: row.bookTitle + ' · ' + row.volumeTitle,
					href: notificationHref({ ...row, chapterId: pair.chapterId }) ?? '/notifications',
					listenHref: notificationListenHref({ ...row, chapterId: pair.chapterId }),
					imageUrl: row.volumeCoverUrl ?? row.bookCoverUrl ?? null
				}
			];
		});
		if (telegramItems.length > 0) await enqueueTelegramNotifications(telegramItems);
	} catch (error) {
		log.warn('Chapter notification delivery failed', error);
	}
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

function notificationPreferenceCondition(
	kind: string,
	preferenceField?: NotificationCampaignInput['preferenceField']
): SQL | undefined {
	if (preferenceField === 'leaderboardNotifications') {
		return or(isNull(userPreferences.userId), eq(userPreferences.leaderboardNotifications, true));
	}
	switch (kind) {
		case 'payment':
			return or(isNull(userPreferences.userId), eq(userPreferences.paymentNotifications, true));
		case 'system':
			return or(isNull(userPreferences.userId), eq(userPreferences.systemNotifications, true));
		case 'new_chapter':
			return or(isNull(userPreferences.userId), eq(userPreferences.chapterNotifications, true));
		case PROPOSAL_NOTIFICATION_KIND:
			return or(isNull(userPreferences.userId), eq(userPreferences.proposalNotifications, true));
		case 'broadcast_official':
			return or(
				isNull(userPreferences.userId),
				eq(userPreferences.broadcastOfficialNotifications, true)
			);
		case 'broadcast_community':
			return or(
				isNull(userPreferences.userId),
				eq(userPreferences.broadcastCommunityNotifications, true)
			);
		default:
			return undefined;
	}
}

export async function createNotificationCampaign(
	input: NotificationCampaignInput
): Promise<number> {
	const requestedIds = input.recipientIds ? [...new Set(input.recipientIds.filter(Boolean))] : null;
	if (requestedIds && requestedIds.length === 0) return 0;
	const prefAllowed = notificationPreferenceCondition(input.kind, input.preferenceField);
	const recipients = await db
		.select({ id: user.id })
		.from(user)
		.leftJoin(userPreferences, eq(userPreferences.userId, user.id))
		.where(and(prefAllowed, requestedIds ? inArray(user.id, requestedIds) : undefined));
	if (recipients.length === 0) return 0;
	const normalizedBody = input.body?.trim() ? input.body.trim() : null;
	const values = recipients.map((recipient) => ({
		userId: recipient.id,
		kind: input.kind,
		title: input.title,
		body: normalizedBody,
		href: input.href,
		imageUrl: input.imageUrl,
		dedupeKey: input.dedupeKey
	}));
	let inserted = 0;
	const insertedRows: Array<{ id: string; userId: string }> = [];
	for (let i = 0; i < values.length; i += 500) {
		const result = await db
			.insert(notifications)
			.values(values.slice(i, i + 500))
			.onConflictDoNothing()
			.returning({ id: notifications.id, userId: notifications.userId });
		inserted += result.length;
		insertedRows.push(...result);
	}
	if (insertedRows.length > 0) {
		await dispatchNotificationDeliveries(
			insertedRows.map((row) => ({
				notificationId: row.id,
				userId: row.userId,
				kind: input.kind,
				title: input.title,
				body: normalizedBody,
				href: input.href,
				imageUrl: input.imageUrl,
				dedupeKey: input.dedupeKey
			}))
		);
	}
	return inserted;
}

interface NotificationDeliveryRow {
	notificationId: string;
	userId: string;
	kind: string;
	title: string;
	body: string | null;
	href: string | null;
	imageUrl: string | null;
	dedupeKey: string;
}

function pushNotificationBody(body: string | null): string {
	const source = body ?? '';
	return source.length > 500 ? source.slice(0, 499) + '…' : source;
}

/** The in-app rows are already persisted; push and Telegram delivery are best-effort. */
async function dispatchNotificationDeliveries(rows: NotificationDeliveryRow[]): Promise<void> {
	if (rows.length === 0) return;
	try {
		await dispatchPushNotifications(
			rows.map((row) => ({
				userId: row.userId,
				notificationId: row.notificationId,
				title: row.title,
				body: pushNotificationBody(row.body),
				url: row.href ?? '/notifications',
				tag: row.dedupeKey.slice(0, 120),
				icon: row.imageUrl ?? null
			}))
		);
	} catch (error) {
		log.warn('Notification push delivery failed', error);
	}
	try {
		const telegramItems: TelegramNotificationInput[] = rows.map((row) => ({
			notificationId: row.notificationId,
			userId: row.userId,
			kind: row.kind,
			title: row.title,
			body: row.body,
			href: row.href,
			imageUrl: row.imageUrl
		}));
		await enqueueTelegramNotifications(telegramItems);
	} catch (error) {
		log.warn('Notification Telegram enqueue failed', error);
	}
}

export interface SubscriptionExpiryNotificationResult {
	before: number;
	after: number;
}

/**
 * Sends one reminder 3 days before a premium subscription expires and one
 * notice after expiry. Both are keyed by the exact expiry timestamp, so a
 * renewed subscription starts a new cycle and repeated ticks/concurrent
 * workers cannot send the same notice twice.
 */
export async function notifySubscriptionExpiry(
	now = new Date()
): Promise<SubscriptionExpiryNotificationResult> {
	const earliestExpiry = new Date(
		now.getTime() - SUBSCRIPTION_EXPIRY_AFTER_WINDOW_DAYS * 86_400_000
	);
	const latestExpiry = new Date(now.getTime() + SUBSCRIPTION_EXPIRY_NOTICE_DAYS * 86_400_000);
	const candidates = await db
		.select({
			userId: subscriptions.userId,
			manualExpiresAt: subscriptions.manualExpiresAt,
			isLifetime: subscriptions.isLifetime,
			blockedAt: subscriptions.blockedAt,
			revokedAt: subscriptions.revokedAt,
			preferenceEnabled: userPreferences.subscriptionExpiryNotifications
		})
		.from(subscriptions)
		.leftJoin(userPreferences, eq(userPreferences.userId, subscriptions.userId))
		.where(
			and(
				isNotNull(subscriptions.manualExpiresAt),
				eq(subscriptions.isLifetime, false),
				isNull(subscriptions.revokedAt),
				isNull(subscriptions.blockedAt),
				gte(subscriptions.manualExpiresAt, earliestExpiry),
				lte(subscriptions.manualExpiresAt, latestExpiry),
				or(
					isNull(userPreferences.userId),
					eq(userPreferences.subscriptionExpiryNotifications, true)
				)
			)
		);
	if (candidates.length === 0) return { before: 0, after: 0 };

	const activeSources = await db
		.select({ userId: subscriptionSources.userId })
		.from(subscriptionSources)
		.where(
			and(
				inArray(subscriptionSources.userId, [...new Set(candidates.map((row) => row.userId))]),
				eq(subscriptionSources.active, true)
			)
		);
	const activeSourceUserIds = new Set(activeSources.map((row) => row.userId));
	const pending: Array<{ userId: string; notice: SubscriptionExpiryNotice }> = [];
	for (const row of candidates) {
		if (!row.manualExpiresAt) continue;
		const notice = resolveSubscriptionExpiryNotice(
			{
				manualExpiresAt: row.manualExpiresAt,
				isLifetime: row.isLifetime,
				blocked: row.blockedAt !== null,
				revoked: row.revokedAt !== null,
				hasActiveSource: activeSourceUserIds.has(row.userId),
				preferenceEnabled: row.preferenceEnabled !== false
			},
			now
		);
		if (notice) pending.push({ userId: row.userId, notice });
	}
	if (pending.length === 0) return { before: 0, after: 0 };

	let before = 0;
	let after = 0;
	const deliveries: NotificationDeliveryRow[] = [];
	for (let i = 0; i < pending.length; i += 500) {
		const chunk = pending.slice(i, i + 500);
		const noticeByDedupeKey = new Map(chunk.map((item) => [item.notice.dedupeKey, item.notice]));
		const insertedRows = await db
			.insert(notifications)
			.values(
				chunk.map(({ userId, notice }) => ({
					userId,
					kind: 'payment',
					title: notice.title,
					body: notice.body,
					href: notice.href,
					imageUrl: null,
					dedupeKey: notice.dedupeKey
				}))
			)
			.onConflictDoNothing()
			.returning({
				id: notifications.id,
				userId: notifications.userId,
				dedupeKey: notifications.dedupeKey
			});
		for (const row of insertedRows) {
			const notice = noticeByDedupeKey.get(row.dedupeKey);
			if (!notice) continue;
			if (notice.phase === 'before') before++;
			else after++;
			deliveries.push({
				notificationId: row.id,
				userId: row.userId,
				kind: 'payment',
				title: notice.title,
				body: notice.body,
				href: notice.href,
				imageUrl: null,
				dedupeKey: notice.dedupeKey
			});
		}
	}
	if (deliveries.length > 0) await dispatchNotificationDeliveries(deliveries);
	return { before, after };
}
export async function sendImportantNotification(input: {
	kind: ImportantNotificationKind;
	title: string;
	body: string | null;
	href: string | null;
	imageUrl: string | null;
	recipientIds?: string[];
	dedupeKey?: string;
}): Promise<number> {
	return createNotificationCampaign({
		...input,
		dedupeKey: input.dedupeKey ?? 'manual:' + randomUUID()
	});
}

export async function sendSystemNotificationToUser(input: {
	userId: string;
	title: string;
	body?: string | null;
	href?: string | null;
}): Promise<number> {
	try {
		return await createNotificationCampaign({
			kind: 'system',
			title: input.title.slice(0, 255),
			body: (input.body ?? null)?.slice(0, 2000) ?? null,
			href: input.href ?? '/notifications',
			imageUrl: null,
			dedupeKey: 'admin-action:' + randomUUID(),
			recipientIds: [input.userId]
		});
	} catch (error) {
		log.warn('Admin action system notification failed', error);
		return 0;
	}
}

export async function sendLeaderboardNotificationToUser(input: {
	userId: string;
	title: string;
	body?: string | null;
	href?: string | null;
	dedupeKey?: string;
}): Promise<number> {
	try {
		return await createNotificationCampaign({
			kind: 'system',
			title: input.title.slice(0, 255),
			body: (input.body ?? null)?.slice(0, 2000) ?? null,
			href: input.href ?? '/donors',
			imageUrl: null,
			dedupeKey: input.dedupeKey ?? 'leaderboard-rank:' + randomUUID(),
			recipientIds: [input.userId],
			preferenceField: 'leaderboardNotifications'
		});
	} catch (error) {
		log.warn('Leaderboard notification failed', error);
		return 0;
	}
}

export async function sendImportantNotificationExample(input: {
	exampleKey: string;
	recipientIds?: string[];
}): Promise<number> {
	const example = getImportantNotificationExample(input.exampleKey);
	if (!example) return 0;
	return createNotificationCampaign({
		kind: example.kind,
		title: example.title,
		body: example.body,
		href: example.href,
		imageUrl: null,
		// Every click is a fresh send: examples intentionally bypass idempotency,
		// only real chapter publish notifications must be deduplicated.
		dedupeKey: 'example:' + example.key + ':' + randomUUID(),
		recipientIds: input.recipientIds
	});
}

export async function getLatestChapterForUpdateExample(): Promise<{
	id: string;
	title: string;
	bookTitle: string;
	volumeTitle: string;
} | null> {
	const [row] = await db
		.select({
			id: chapters.id,
			title: chapters.title,
			bookTitle: books.title,
			volumeTitle: volumes.title
		})
		.from(chapters)
		.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
		.innerJoin(books, eq(volumes.bookId, books.id))
		.where(
			and(
				eq(chapters.published, true),
				eq(volumes.published, true),
				isNull(chapters.parentChapterId)
			)
		)
		.orderBy(desc(chapters.updatedAt), desc(chapters.createdAt))
		.limit(1);
	return row ?? null;
}

export async function sendUpdateNotificationExample(
	recipientIds?: string[]
): Promise<NotificationExampleResult> {
	const chapter = await getLatestChapterForUpdateExample();
	if (!chapter) return { inserted: 0 };
	const requestedIds = recipientIds ? [...new Set(recipientIds.filter(Boolean))] : null;
	if (requestedIds && requestedIds.length === 0) {
		return { inserted: 0, chapterId: chapter.id, chapterTitle: chapter.title };
	}
	const recipients = await db
		.select({ id: user.id })
		.from(user)
		.leftJoin(userPreferences, eq(userPreferences.userId, user.id))
		.where(
			and(
				or(isNull(userPreferences.userId), eq(userPreferences.chapterNotifications, true)),
				requestedIds ? inArray(user.id, requestedIds) : undefined
			)
		);
	if (recipients.length === 0) {
		return { inserted: 0, chapterId: chapter.id, chapterTitle: chapter.title };
	}
	// Examples may be sent any number of times. Use a fresh dedupe key for each
	// click so the normal chapter-publish deduplication does not block them.
	const dedupeKey = 'example-chapter:' + chapter.id + ':' + randomUUID();
	const values = recipients.map((recipient) => ({
		userId: recipient.id,
		kind: CHAPTER_NOTIFICATION_KIND,
		chapterId: chapter.id,
		dedupeKey
	}));
	let inserted = 0;
	const insertedPairs: Array<{
		notificationId: string;
		userId: string;
		chapterId: string | null;
	}> = [];
	for (let i = 0; i < values.length; i += 500) {
		const result = await db
			.insert(notifications)
			.values(values.slice(i, i + 500))
			.onConflictDoNothing()
			.returning({ id: notifications.id, userId: notifications.userId });
		inserted += result.length;
		for (const row of result)
			insertedPairs.push({
				notificationId: row.id,
				userId: row.userId,
				chapterId: chapter.id
			});
	}
	if (insertedPairs.length > 0) await dispatchChapterPushNotifications(insertedPairs);
	return { inserted, chapterId: chapter.id, chapterTitle: chapter.title };
}
export async function notifyMomentProposalReviewed(input: {
	submissionId: string;
	userId: string;
	decision: 'approved' | 'rejected';
	title: string;
	bookTitle: string;
	chapterTitle: string;
	timestampSeconds: number;
	reviewComment?: string | null;
	imageUrl?: string | null;
}): Promise<number> {
	const approved = input.decision === 'approved';
	const title = approved ? 'Предложение таймкода одобрено' : 'Предложение таймкода отклонено';
	const context = [
		input.title,
		[input.bookTitle, input.chapterTitle].filter(Boolean).join(' · '),
		formatDuration(Math.max(0, Math.round(input.timestampSeconds)))
	]
		.filter(Boolean)
		.join('\n');
	const body = [
		context,
		input.reviewComment?.trim() ? 'Комментарий: ' + input.reviewComment.trim() : ''
	]
		.filter(Boolean)
		.join('\n');
	return createNotificationCampaign({
		kind: PROPOSAL_NOTIFICATION_KIND,
		title,
		body,
		href: '/profile/moments?status=' + input.decision,
		imageUrl: input.imageUrl ?? null,
		dedupeKey: 'moment-proposal:' + input.submissionId + ':' + input.decision,
		recipientIds: [input.userId]
	});
}

export async function notifyBroadcastStarted(input: {
	broadcastId: string;
	title: string;
	hostUserId: string | null;
	hostName?: string | null;
	description?: string | null;
	coverUrl?: string | null;
}): Promise<number> {
	const community = Boolean(input.hostUserId);
	const kind = community ? 'broadcast_community' : 'broadcast_official';
	const title = community
		? 'Началась трансляция сообщества — ' + input.title
		: 'Началась официальная трансляция — ' + input.title;
	const body = community
		? input.hostName
			? 'Ведёт: ' + input.hostName
			: 'Трансляция сообщества уже в эфире'
		: input.description?.trim() || 'Официальная трансляция уже в эфире';
	return createNotificationCampaign({
		kind,
		title: title.slice(0, 255),
		body,
		href: '/broadcasts/' + encodeURIComponent(input.broadcastId),
		imageUrl: input.coverUrl ?? null,
		dedupeKey: 'broadcast_started:' + input.broadcastId
	});
}

export async function notifyBroadcastRescheduled(input: {
	broadcastId: string;
	title: string;
	hostUserId: string | null;
	hostName?: string | null;
	description?: string | null;
	coverUrl?: string | null;
	previousStartAt: Date | string;
	scheduledStartAt: Date | string;
}): Promise<number> {
	const community = Boolean(input.hostUserId);
	const kind = community ? 'broadcast_community' : 'broadcast_official';
	const title = community
		? 'Трансляция сообщества перенесена — ' + input.title
		: 'Официальная трансляция перенесена — ' + input.title;
	const body =
		'Было: ' +
		formatMoscowDateTime(input.previousStartAt) +
		'\nСтало: ' +
		formatMoscowDateTime(input.scheduledStartAt);
	return createNotificationCampaign({
		kind,
		title: title.slice(0, 255),
		body,
		href: '/broadcasts/' + encodeURIComponent(input.broadcastId),
		imageUrl: input.coverUrl ?? null,
		dedupeKey:
			'broadcast_rescheduled:' +
			input.broadcastId +
			':' +
			new Date(input.scheduledStartAt).toISOString()
	});
}

export async function notifyBroadcastCancelled(input: {
	broadcastId: string;
	title: string;
	hostUserId: string | null;
	hostName?: string | null;
	description?: string | null;
	coverUrl?: string | null;
}): Promise<number> {
	const community = Boolean(input.hostUserId);
	const kind = community ? 'broadcast_community' : 'broadcast_official';
	const title = community
		? 'Трансляция сообщества отменена — ' + input.title
		: 'Официальная трансляция отменена — ' + input.title;
	return createNotificationCampaign({
		kind,
		title: title.slice(0, 255),
		body: 'Эфир был отменён. Следите за новыми трансляциями в разделе «Трансляции».',
		href: '/broadcasts',
		imageUrl: input.coverUrl ?? null,
		dedupeKey: 'broadcast_cancelled:' + input.broadcastId
	});
}

export const NOTIFICATION_CAMPAIGN_SORTS = [
	'newest',
	'oldest',
	'most_read',
	'least_read',
	'largest',
	'smallest',
	'title'
] as const;
export type NotificationCampaignSort = (typeof NOTIFICATION_CAMPAIGN_SORTS)[number];

export interface NotificationCampaignQuery {
	q?: string;
	kind?: NotificationKind | 'all';
	sort?: NotificationCampaignSort;
	page?: number;
	pageSize?: number;
}

export interface NotificationCampaignPage {
	items: NotificationCampaignRow[];
	total: number;
	page: number;
	pageSize: number;
	totalPages: number;
	q: string;
	kind: NotificationKind | 'all';
	sort: NotificationCampaignSort;
}

export function normalizeNotificationCampaignSort(value: unknown): NotificationCampaignSort {
	return typeof value === 'string' &&
		(NOTIFICATION_CAMPAIGN_SORTS as readonly string[]).includes(value)
		? (value as NotificationCampaignSort)
		: 'newest';
}

export async function listNotificationCampaigns(
	query: NotificationCampaignQuery = {}
): Promise<NotificationCampaignPage> {
	const q = (query.q ?? '').trim().slice(0, 120);
	const kind: NotificationKind | 'all' = isNotificationKind(query.kind) ? query.kind : 'all';
	const sort = normalizeNotificationCampaignSort(query.sort);
	const pageSize = Math.max(5, Math.min(50, Math.floor(query.pageSize ?? 15)));
	const campaigns = db
		.select({
			dedupeKey: notifications.dedupeKey,
			kind: notifications.kind,
			title: sql<string | null>`max(${notifications.title})`.as('title'),
			chapterTitle: sql<string | null>`max(${chapters.title})`.as('chapterTitle'),
			body: sql<string | null>`max(${notifications.body})`.as('body'),
			href: sql<string | null>`max(${notifications.href})`.as('href'),
			imageUrl: sql<string | null>`max(${notifications.imageUrl})`.as('imageUrl'),
			createdAt: sql<Date | string>`min(${notifications.createdAt})`.as('createdAt'),
			total: sql<number>`count(*)::int`.as('total'),
			read: sql<number>`count(*) filter (where ${notifications.readAt} is not null)::int`.as('read')
		})
		.from(notifications)
		.leftJoin(chapters, eq(notifications.chapterId, chapters.id))
		.groupBy(notifications.dedupeKey, notifications.kind)
		.as('campaigns');

	const conditions: SQL[] = [];
	if (kind !== 'all') conditions.push(eq(campaigns.kind, kind));
	if (q) {
		const pattern = '%' + q + '%';
		const search = or(
			ilike(campaigns.title, pattern),
			ilike(campaigns.chapterTitle, pattern),
			ilike(campaigns.dedupeKey, pattern),
			ilike(sql<string>`coalesce(${campaigns.body}, '')`, pattern)
		);
		if (search) conditions.push(search);
	}
	const whereCondition = conditions.length > 0 ? and(...conditions) : undefined;
	const orderBy =
		sort === 'oldest'
			? [asc(campaigns.createdAt), asc(campaigns.dedupeKey)]
			: sort === 'most_read'
				? [desc(campaigns.read), desc(campaigns.createdAt)]
				: sort === 'least_read'
					? [asc(campaigns.read), desc(campaigns.createdAt)]
					: sort === 'largest'
						? [desc(campaigns.total), desc(campaigns.createdAt)]
						: sort === 'smallest'
							? [asc(campaigns.total), desc(campaigns.createdAt)]
							: sort === 'title'
								? [
										asc(sql<string>`coalesce(${campaigns.title}, ${campaigns.chapterTitle}, '')`),
										desc(campaigns.createdAt)
									]
								: [desc(campaigns.createdAt), desc(campaigns.dedupeKey)];
	const [totalRow] = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(campaigns)
		.where(whereCondition);
	const total = Number(totalRow?.count ?? 0);
	const totalPages = Math.max(1, Math.ceil(total / pageSize));
	const page = Math.max(1, Math.min(totalPages, Math.floor(query.page ?? 1)));
	const rows = await db
		.select()
		.from(campaigns)
		.where(whereCondition)
		.orderBy(...orderBy)
		.limit(pageSize)
		.offset((page - 1) * pageSize);
	return {
		items: rows.map((row) => ({
			dedupeKey: row.dedupeKey,
			kind: row.kind,
			kindLabel: notificationKindLabel(row.kind),
			title: row.title ?? row.chapterTitle ?? notificationKindLabel(row.kind),
			body: row.body,
			href: row.href,
			imageUrl: row.imageUrl,
			total: Number(row.total),
			read: Number(row.read),
			createdAt: new Date(row.createdAt).toISOString()
		})),
		total,
		page,
		pageSize,
		totalPages,
		q,
		kind,
		sort
	};
}

export interface NotificationCampaignDeletion {
	deleted: number;
	telegramMessages: number;
}

export async function deleteNotificationCampaign(
	dedupeKey: string
): Promise<NotificationCampaignDeletion> {
	const result = await db.transaction(async (tx) => {
		const campaignRows = await tx
			.select({ id: notifications.id })
			.from(notifications)
			.where(eq(notifications.dedupeKey, dedupeKey));
		if (campaignRows.length === 0) {
			return { deleted: 0, targets: [] as TelegramMessageDeletionTarget[] };
		}
		const ids = campaignRows.map((row) => row.id);
		// Cancel queued deliveries first: an in-flight sender loses the conditional
		// pending -> sent UPDATE and deletes its just-sent message itself.
		await tx
			.update(telegramDeliveries)
			.set({ status: 'cancelled' })
			.where(
				and(
					inArray(telegramDeliveries.notificationId, ids),
					eq(telegramDeliveries.status, 'pending')
				)
			);
		const sentMessages = await tx
			.select({
				chatId: telegramDeliveries.chatId,
				messageId: telegramDeliveries.telegramMessageId
			})
			.from(telegramDeliveries)
			.where(
				and(
					inArray(telegramDeliveries.notificationId, ids),
					isNotNull(telegramDeliveries.telegramMessageId)
				)
			);
		const deleted = await tx
			.delete(notifications)
			.where(inArray(notifications.id, ids))
			.returning({ id: notifications.id });
		if (deleted.length === 0) {
			return { deleted: 0, targets: [] as TelegramMessageDeletionTarget[] };
		}
		const targets = sentMessages.flatMap((row) =>
			row.messageId === null ? [] : [{ chatId: row.chatId, messageId: row.messageId }]
		);
		return { deleted: deleted.length, targets };
	});
	if (result.targets.length > 0) await scheduleTelegramMessageDeletions(result.targets);
	return { deleted: result.deleted, telegramMessages: result.targets.length };
}

export interface NotificationUserOption {
	id: string;
	name: string;
	email: string;
}

export async function listNotificationUserOptions(limit = 5000): Promise<NotificationUserOption[]> {
	return db
		.select({ id: user.id, name: user.name, email: user.email })
		.from(user)
		.orderBy(user.name)
		.limit(Math.max(1, Math.min(5000, limit)));
}

export async function getNotificationAdminCounts(): Promise<{
	users: number;
	notifications: number;
	unread: number;
	payments: number;
	system: number;
	updates: number;
}> {
	const [userRow] = await db.select({ count: sql<number>`count(*)::int` }).from(user);
	const countRows = await db
		.select({
			kind: notifications.kind,
			count: sql<number>`count(*)::int`,
			unread: sql<number>`count(*) filter (where ${notifications.readAt} is null)::int`
		})
		.from(notifications)
		.groupBy(notifications.kind);
	let notificationsCount = 0;
	let unread = 0;
	let payments = 0;
	let system = 0;
	let updates = 0;
	for (const row of countRows) {
		notificationsCount += Number(row.count);
		unread += Number(row.unread);
		if (row.kind === 'payment') payments += Number(row.count);
		if (row.kind === 'system') system += Number(row.count);
		if (row.kind === 'new_chapter') updates += Number(row.count);
	}
	return {
		users: Number(userRow?.count ?? 0),
		notifications: notificationsCount,
		unread,
		payments,
		system,
		updates
	};
}
