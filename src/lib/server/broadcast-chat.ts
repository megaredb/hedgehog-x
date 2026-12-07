import { and, asc, desc, eq, gt, inArray, lt, or, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcastMessages, broadcastReactions } from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import { sanitizeDisplayName } from '$lib/utils/display-name';
import {
	getSubscriptionSummary,
	getSubscriptionSummaries
} from '$lib/server/subscriptions/entitlement';
import { fetchLinkPreview } from '$lib/server/og-preview';
import {
	CHAT_RATE_LIMIT,
	CHAT_RATE_WINDOW_MS,
	type BroadcastChatMessage
} from '$lib/broadcasts/domain';

export const CHAT_PAGE_SIZE = 30;

export interface ChatMessage extends BroadcastChatMessage<Date> {
	role: string;
	replyToId: string | null;
	replyToName: string | null;
	replyToBody: string | null;
	linkUrl: string | null;
	linkTitle: string | null;
	linkDescription: string | null;
	linkImage: string | null;
	taggedIllustrationIds: string[];
	reactions: Record<string, number>;
	myReaction: string | null;
}

export async function deleteBroadcastMessage(
	broadcastId: string,
	messageId: string
): Promise<boolean> {
	const deleted = await db
		.delete(broadcastMessages)
		.where(and(eq(broadcastMessages.broadcastId, broadcastId), eq(broadcastMessages.id, messageId)))
		.returning({ id: broadcastMessages.id });
	return deleted.length > 0;
}

export async function listMessages(
	broadcastId: string,
	startedAt: Date | null,
	afterCreatedAt?: Date,
	viewerUserId?: string | null,
	limit = CHAT_PAGE_SIZE,
	beforeCreatedAt?: Date,
	afterId?: string,
	beforeId?: string
): Promise<ChatMessage[]> {
	const afterCond = afterCreatedAt
		? afterId
			? or(
					gt(broadcastMessages.createdAt, afterCreatedAt),
					and(eq(broadcastMessages.createdAt, afterCreatedAt), gt(broadcastMessages.id, afterId))
				)
			: gt(broadcastMessages.createdAt, afterCreatedAt)
		: undefined;
	const beforeCond = beforeCreatedAt
		? beforeId
			? or(
					lt(broadcastMessages.createdAt, beforeCreatedAt),
					and(eq(broadcastMessages.createdAt, beforeCreatedAt), lt(broadcastMessages.id, beforeId))
				)
			: lt(broadcastMessages.createdAt, beforeCreatedAt)
		: undefined;
	const isForward = Boolean(afterCreatedAt);

	const rows = await db
		.select({
			id: broadcastMessages.id,
			userId: broadcastMessages.userId,
			body: broadcastMessages.body,
			replyToId: broadcastMessages.replyToId,
			replyToName: broadcastMessages.replyToName,
			replyToBody: broadcastMessages.replyToBody,
			linkUrl: broadcastMessages.linkUrl,
			linkTitle: broadcastMessages.linkTitle,
			linkDescription: broadcastMessages.linkDescription,
			linkImage: broadcastMessages.linkImage,
			taggedIllustrationIds: broadcastMessages.taggedIllustrationIds,
			offsetSeconds: broadcastMessages.offsetSeconds,
			createdAt: broadcastMessages.createdAt,
			name: user.name,
			role: user.role,
			image: user.image,
			telegramAvatar: user.telegramAvatar,
			discordAvatar: user.discordAvatar
		})
		.from(broadcastMessages)
		.leftJoin(user, eq(user.id, broadcastMessages.userId))
		.where(and(eq(broadcastMessages.broadcastId, broadcastId), afterCond, beforeCond))
		.orderBy(
			...(isForward
				? [asc(broadcastMessages.createdAt), asc(broadcastMessages.id)]
				: [desc(broadcastMessages.createdAt), desc(broadcastMessages.id)])
		)
		.limit(limit);
	const messageIds = rows.map((row) => row.id);
	const replyToIds = [
		...new Set(rows.map((row) => row.replyToId).filter((id): id is string => Boolean(id)))
	];
	const [reactionRows, myReactionRows, replyTargetRows] = await Promise.all([
		messageIds.length
			? db
					.select({
						messageId: broadcastReactions.messageId,
						emoji: broadcastReactions.emoji,
						value: sql<number>`count(*)`
					})
					.from(broadcastReactions)
					.where(inArray(broadcastReactions.messageId, messageIds))
					.groupBy(broadcastReactions.messageId, broadcastReactions.emoji)
			: Promise.resolve([]),
		viewerUserId && messageIds.length
			? db
					.select({ messageId: broadcastReactions.messageId, emoji: broadcastReactions.emoji })
					.from(broadcastReactions)
					.where(
						and(
							inArray(broadcastReactions.messageId, messageIds),
							eq(broadcastReactions.userId, viewerUserId)
						)
					)
			: Promise.resolve([]),
		replyToIds.length
			? db
					.select({
						id: broadcastMessages.id,
						userId: broadcastMessages.userId,
						name: user.name
					})
					.from(broadcastMessages)
					.leftJoin(user, eq(user.id, broadcastMessages.userId))
					.where(inArray(broadcastMessages.id, replyToIds))
			: Promise.resolve([])
	]);
	const reactionsByMessage = new Map<string, Record<string, number>>();
	for (const reaction of reactionRows) {
		const current = reactionsByMessage.get(reaction.messageId) ?? {};
		current[reaction.emoji] = Number(reaction.value);
		reactionsByMessage.set(reaction.messageId, current);
	}
	for (const [messageId, counts] of reactionsByMessage) {
		reactionsByMessage.set(
			messageId,
			Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1]))
		);
	}
	const myReactionByMessage = new Map(myReactionRows.map((row) => [row.messageId, row.emoji]));
	const replyTargetById = new Map(replyTargetRows.map((row) => [row.id, row]));
	const userIds = [
		...new Set(rows.map((row) => row.userId).filter((id): id is string => Boolean(id)))
	];
	const summaries = await getSubscriptionSummaries(userIds);
	const orderedRows = isForward ? rows : rows.reverse();
	return orderedRows.map((row) => {
		const replyTarget = row.replyToId ? replyTargetById.get(row.replyToId) : undefined;
		const resolvedReplyToName = row.replyToId
			? replyTarget?.userId
				? sanitizeDisplayName(replyTarget.name)
				: 'Гость'
			: null;
		return {
			id: row.id,
			userId: row.userId,
			name: sanitizeDisplayName(row.name),
			role: row.role ?? 'user',
			avatar: row.image || row.telegramAvatar || row.discordAvatar || null,
			body: row.body,
			createdAt: row.createdAt,
			replyToId: row.replyToId,
			replyToName: resolvedReplyToName,
			replyToBody: row.replyToBody,
			linkUrl: row.linkUrl,
			linkTitle: row.linkTitle,
			linkDescription: row.linkDescription,
			linkImage: row.linkImage,
			taggedIllustrationIds: row.taggedIllustrationIds ?? [],
			offsetSeconds:
				row.offsetSeconds ??
				(startedAt
					? Math.max(0, Math.round((row.createdAt.getTime() - startedAt.getTime()) / 1000))
					: 0),
			subscription: summaries.get(row.userId ?? '')?.isLifetime
				? 'lifetime'
				: summaries.get(row.userId ?? '')?.active
					? 'active'
					: 'none',
			reactions: reactionsByMessage.get(row.id) ?? {},
			myReaction: myReactionByMessage.get(row.id) ?? null
		};
	});
}

export async function chatRateLimitMessage(
	broadcastId: string,
	userId: string,
	now = new Date()
): Promise<boolean> {
	const since = new Date(now.getTime() - CHAT_RATE_WINDOW_MS);
	const [row] = await db
		.select({ value: sql<number>`count(*)` })
		.from(broadcastMessages)
		.where(
			and(
				eq(broadcastMessages.broadcastId, broadcastId),
				eq(broadcastMessages.userId, userId),
				gt(broadcastMessages.createdAt, since)
			)
		);
	return Number(row?.value ?? 0) < CHAT_RATE_LIMIT;
}

export type AddMessageResult =
	| { message: ChatMessage; error: null }
	| { message: null; error: 'rate_limited' | 'reply_not_found' };

export async function addMessage(
	broadcastId: string,
	userId: string,
	body: string,
	currentHost?: string,
	replyToId?: string,
	taggedIllustrationIds: string[] = [],
	offsetSeconds = 0
): Promise<AddMessageResult> {
	let replyToName: string | null = null;
	let replyToBody: string | null = null;
	if (replyToId) {
		const [target] = await db
			.select({ body: broadcastMessages.body, userId: broadcastMessages.userId, name: user.name })
			.from(broadcastMessages)
			.leftJoin(user, eq(user.id, broadcastMessages.userId))
			.where(
				and(eq(broadcastMessages.id, replyToId), eq(broadcastMessages.broadcastId, broadcastId))
			)
			.limit(1);
		if (!target) return { message: null, error: 'reply_not_found' };
		replyToName = target.userId ? sanitizeDisplayName(target.name) : 'Гость';
		replyToBody = target.body;
	}
	const link = body.match(/https?:\/\/[^\s<>"']+/i)?.[0] ?? null;
	const preview = link ? await fetchLinkPreview(link, currentHost) : null;

	const inserted = await db.transaction(async (tx) => {
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtext(${broadcastId}), hashtext(${userId}))`
		);
		const since = new Date(Date.now() - CHAT_RATE_WINDOW_MS);
		const [countRow] = await tx
			.select({ value: sql<number>`count(*)` })
			.from(broadcastMessages)
			.where(
				and(
					eq(broadcastMessages.broadcastId, broadcastId),
					eq(broadcastMessages.userId, userId),
					gt(broadcastMessages.createdAt, since)
				)
			);
		if (Number(countRow?.value ?? 0) >= CHAT_RATE_LIMIT) {
			return null;
		}
		const [row] = await tx
			.insert(broadcastMessages)
			.values({
				broadcastId,
				userId,
				body,
				replyToId: replyToId ?? null,
				replyToName,
				replyToBody,
				linkUrl: link,
				linkTitle: preview?.title ?? null,
				linkDescription: preview?.description ?? null,
				linkImage: preview?.image ?? null,
				taggedIllustrationIds,
				offsetSeconds: Math.max(0, Math.round(offsetSeconds))
			})
			.returning({ id: broadcastMessages.id, createdAt: broadcastMessages.createdAt });
		return row ?? null;
	});

	if (!inserted) return { message: null, error: 'rate_limited' };
	const [profile] = await db
		.select({
			name: user.name,
			role: user.role,
			image: user.image,
			telegramAvatar: user.telegramAvatar,
			discordAvatar: user.discordAvatar
		})
		.from(user)
		.where(eq(user.id, userId))
		.limit(1);
	const summary = await getSubscriptionSummary(userId);
	return {
		error: null,
		message: {
			id: inserted.id,
			userId,
			name: sanitizeDisplayName(profile?.name),
			role: profile?.role ?? 'user',
			avatar: profile?.image || profile?.telegramAvatar || profile?.discordAvatar || null,
			body,
			createdAt: inserted.createdAt,
			offsetSeconds: Math.max(0, Math.round(offsetSeconds)),
			subscription: summary.isLifetime ? 'lifetime' : summary.active ? 'active' : 'none',
			replyToId: replyToId ?? null,
			replyToName,
			replyToBody,
			linkUrl: link,
			linkTitle: preview?.title ?? null,
			linkDescription: preview?.description ?? null,
			linkImage: preview?.image ?? null,
			taggedIllustrationIds,
			reactions: {},
			myReaction: null
		}
	};
}
