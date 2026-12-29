import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	broadcastChatMutes,
	broadcastMessages,
	broadcastPinEvents,
	broadcastReactions,
	broadcasts
} from '$lib/server/db';
import { user } from '$lib/server/db';
import { sanitizeDisplayName } from '$lib/shared/lib/utils';
import {
	getSubscriptionSummary,
	getSubscriptionSummaries
} from '$lib/server/subscriptions/entitlement';
import { fetchLinkPreview } from '$lib/server/og-preview';
import {
	CHAT_RATE_LIMIT,
	CHAT_RATE_WINDOW_MS,
	isMuteActive,
	isProtectedFromMute,
	slowModeRemainingSeconds,
	type MuteDurationMinutes
} from '$lib/entities/chat';
import type { ChatMuteEntry, ChatPinnedMessage, MyChatMute } from '$lib/entities/chat';
import type { BroadcastChatMessage } from '$lib/entities/broadcast';
import { invalidateActiveBroadcastCache } from '$lib/server/broadcast-state';
import {
	deleteBroadcastChatMentionNotifications,
	deleteBroadcastChatMentionNotificationsForMessages,
	notifyBroadcastChatMentions
} from '$lib/server/broadcast-mentions';
import { loadBroadcastGifMap, loadBroadcastStickerMap } from '$lib/server/broadcast-chat-assets';
import type { BroadcastChatGif, BroadcastChatSticker } from '$lib/entities/broadcast';
import {
	chatSubscriptionStatus,
	isChatMessageVisibleAtProgramTime,
	resolvePinnedMessageIdAtProgramTime
} from '$lib/entities/broadcast';

export const CHAT_PAGE_SIZE = 30;

function resolveDisplayName(
	customName: string | null | undefined,
	name: string | null | undefined
): string {
	return sanitizeDisplayName(customName?.trim() || name);
}

function resolveAvatar(
	customAvatar: string | null | undefined,
	image: string | null | undefined,
	telegramAvatar: string | null | undefined,
	discordAvatar: string | null | undefined
): string | null {
	return customAvatar?.trim() || image || telegramAvatar || discordAvatar || null;
}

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
	taggedMomentKeys: string[];
	editedAt: Date | null;
	sticker: BroadcastChatSticker | null;
	gif: BroadcastChatGif | null;
	reactions: Record<string, number>;
	myReaction: string | null;
}

export interface EditedChatMessage {
	id: string;
	body: string;
	editedAt: Date;
	linkUrl: string | null;
	linkTitle: string | null;
	linkDescription: string | null;
	linkImage: string | null;
}

/** Edit the author's own chat message until the broadcast ends. */
export async function editBroadcastMessage(
	broadcastId: string,
	messageId: string,
	authorUserId: string,
	body: string,
	currentHost?: string
): Promise<{ message: EditedChatMessage; error: null } | { message: null; error: 'not_found' }> {
	const [target] = await db
		.select({ id: broadcastMessages.id, body: broadcastMessages.body })
		.from(broadcastMessages)
		.where(
			and(
				eq(broadcastMessages.id, messageId),
				eq(broadcastMessages.broadcastId, broadcastId),
				eq(broadcastMessages.userId, authorUserId),
				isNull(broadcastMessages.deletedAt)
			)
		)
		.limit(1);
	if (!target) return { message: null, error: 'not_found' };
	const link = body.match(/https?:\/\/[^\s<>"']+/i)?.[0] ?? null;
	const preview = link ? await fetchLinkPreview(link, currentHost) : null;
	const editedAt = new Date();
	const [updated] = await db
		.update(broadcastMessages)
		.set({
			body,
			linkUrl: link,
			linkTitle: preview?.title ?? null,
			linkDescription: preview?.description ?? null,
			linkImage: preview?.image ?? null,
			editedAt
		})
		.where(
			and(
				eq(broadcastMessages.id, messageId),
				eq(broadcastMessages.broadcastId, broadcastId),
				eq(broadcastMessages.userId, authorUserId),
				isNull(broadcastMessages.deletedAt)
			)
		)
		.returning({
			id: broadcastMessages.id,
			body: broadcastMessages.body,
			editedAt: broadcastMessages.editedAt,
			linkUrl: broadcastMessages.linkUrl,
			linkTitle: broadcastMessages.linkTitle,
			linkDescription: broadcastMessages.linkDescription,
			linkImage: broadcastMessages.linkImage
		});
	if (!updated?.editedAt) return { message: null, error: 'not_found' };
	const [author] = await db
		.select({ name: user.name, customName: user.customName })
		.from(user)
		.where(eq(user.id, authorUserId))
		.limit(1);
	await notifyBroadcastChatMentions({
		broadcastId,
		messageId,
		body: updated.body,
		senderId: authorUserId,
		senderName: resolveDisplayName(author?.customName, author?.name),
		previousBody: target.body
	});
	return { message: { ...updated, editedAt: updated.editedAt }, error: null };
}

export async function deleteBroadcastMessage(
	broadcastId: string,
	messageId: string,
	actorUserId: string | null = null
): Promise<boolean> {
	const deleted = await db.transaction(async (tx) => {
		const updated = await tx
			.update(broadcastMessages)
			.set({ deletedAt: new Date(), deletedBy: actorUserId })
			.where(
				and(
					eq(broadcastMessages.broadcastId, broadcastId),
					eq(broadcastMessages.id, messageId),
					isNull(broadcastMessages.deletedAt)
				)
			)
			.returning({ id: broadcastMessages.id });
		if (updated.length > 0) {
			await tx
				.update(broadcasts)
				.set({ pinnedMessageId: null, updatedAt: new Date() })
				.where(and(eq(broadcasts.id, broadcastId), eq(broadcasts.pinnedMessageId, messageId)));
		}
		return updated;
	});
	if (deleted.length > 0) {
		invalidateActiveBroadcastCache(broadcastId);
		await deleteBroadcastChatMentionNotifications(messageId);
	}
	return deleted.length > 0;
}

export async function purgeUserBroadcastMessages(
	broadcastId: string,
	targetUserId: string,
	actorUserId: string,
	hostUserId: string | null = null
): Promise<
	{ ok: true; deletedIds: string[] } | { ok: false; error: 'self' | 'not_found' | 'protected' }
> {
	if (targetUserId === actorUserId) return { ok: false, error: 'self' };
	const [target] = await db
		.select({ id: user.id, role: user.role })
		.from(user)
		.where(eq(user.id, targetUserId))
		.limit(1);
	if (!target) return { ok: false, error: 'not_found' };
	if (isProtectedFromMute(target.id, target.role, hostUserId)) {
		return { ok: false, error: 'protected' };
	}

	const deletedIds = await db.transaction(async (tx) => {
		const updated = await tx
			.update(broadcastMessages)
			.set({ deletedAt: new Date(), deletedBy: actorUserId })
			.where(
				and(
					eq(broadcastMessages.broadcastId, broadcastId),
					eq(broadcastMessages.userId, targetUserId),
					isNull(broadcastMessages.deletedAt)
				)
			)
			.returning({ id: broadcastMessages.id });
		const ids = updated.map((row) => row.id);
		if (ids.length > 0) {
			await tx
				.update(broadcasts)
				.set({ pinnedMessageId: null, updatedAt: new Date() })
				.where(and(eq(broadcasts.id, broadcastId), inArray(broadcasts.pinnedMessageId, ids)));
		}
		return ids;
	});
	if (deletedIds.length > 0) {
		invalidateActiveBroadcastCache(broadcastId);
		await deleteBroadcastChatMentionNotificationsForMessages(deletedIds);
	}
	return { ok: true, deletedIds };
}

export async function listDeletedMessageIds(broadcastId: string): Promise<string[]> {
	const rows = await db
		.select({ id: broadcastMessages.id })
		.from(broadcastMessages)
		.where(
			and(eq(broadcastMessages.broadcastId, broadcastId), isNotNull(broadcastMessages.deletedAt))
		)
		.orderBy(desc(broadcastMessages.deletedAt))
		.limit(500);
	return rows.map((row) => row.id);
}

export async function getMyBroadcastMute(
	broadcastId: string,
	userId: string,
	endedAt: Date | null,
	now = new Date()
): Promise<MyChatMute | null> {
	const [row] = await db
		.select({
			expiresAt: broadcastChatMutes.expiresAt,
			createdAt: broadcastChatMutes.createdAt
		})
		.from(broadcastChatMutes)
		.where(
			and(eq(broadcastChatMutes.broadcastId, broadcastId), eq(broadcastChatMutes.userId, userId))
		)
		.limit(1);
	if (!row || !isMuteActive(row, endedAt, now)) return null;
	return {
		expiresAt: row.expiresAt?.toISOString() ?? null,
		untilEnd: row.expiresAt === null
	};
}

export async function listActiveBroadcastMutes(
	broadcastId: string,
	endedAt: Date | null,
	now = new Date()
): Promise<ChatMuteEntry[]> {
	const rows = await db
		.select({
			userId: broadcastChatMutes.userId,
			expiresAt: broadcastChatMutes.expiresAt,
			createdAt: broadcastChatMutes.createdAt,
			name: user.name,
			customName: user.customName,
			image: user.image,
			customAvatar: user.customAvatar,
			telegramAvatar: user.telegramAvatar,
			discordAvatar: user.discordAvatar
		})
		.from(broadcastChatMutes)
		.innerJoin(user, eq(user.id, broadcastChatMutes.userId))
		.where(eq(broadcastChatMutes.broadcastId, broadcastId))
		.orderBy(desc(broadcastChatMutes.createdAt))
		.limit(200);
	return rows
		.filter((row) =>
			isMuteActive({ expiresAt: row.expiresAt, createdAt: row.createdAt }, endedAt, now)
		)
		.map((row) => ({
			userId: row.userId,
			name: resolveDisplayName(row.customName, row.name),
			image: resolveAvatar(row.customAvatar, row.image, row.telegramAvatar, row.discordAvatar),
			expiresAt: row.expiresAt?.toISOString() ?? null,
			createdAt: row.createdAt.toISOString()
		}));
}

export async function muteBroadcastUser(
	broadcastId: string,
	targetUserId: string,
	actorUserId: string,
	durationMinutes: MuteDurationMinutes,
	hostUserId: string | null,
	reason?: string | null
): Promise<{ ok: true } | { ok: false; error: 'self' | 'not_found' | 'protected' }> {
	if (targetUserId === actorUserId) return { ok: false, error: 'self' };
	const [target] = await db
		.select({ id: user.id, role: user.role })
		.from(user)
		.where(eq(user.id, targetUserId))
		.limit(1);
	if (!target) return { ok: false, error: 'not_found' };
	if (isProtectedFromMute(target.id, target.role, hostUserId)) {
		return { ok: false, error: 'protected' };
	}
	const now = new Date();
	const expiresAt =
		durationMinutes !== null ? new Date(now.getTime() + durationMinutes * 60_000) : null;
	await db
		.insert(broadcastChatMutes)
		.values({
			broadcastId,
			userId: targetUserId,
			mutedBy: actorUserId,
			expiresAt,
			reason: reason?.trim().slice(0, 240) || null,
			createdAt: now
		})
		.onConflictDoUpdate({
			target: [broadcastChatMutes.broadcastId, broadcastChatMutes.userId],
			set: {
				mutedBy: actorUserId,
				expiresAt,
				reason: reason?.trim().slice(0, 240) || null,
				createdAt: now
			}
		});
	return { ok: true };
}

export async function unmuteBroadcastUser(
	broadcastId: string,
	targetUserId: string
): Promise<boolean> {
	const deleted = await db
		.delete(broadcastChatMutes)
		.where(
			and(
				eq(broadcastChatMutes.broadcastId, broadcastId),
				eq(broadcastChatMutes.userId, targetUserId)
			)
		)
		.returning({ userId: broadcastChatMutes.userId });
	return deleted.length > 0;
}

export async function loadPinnedBroadcastMessage(
	broadcastId: string,
	pinnedMessageId: string | null | undefined
): Promise<ChatPinnedMessage | null> {
	if (!pinnedMessageId) return null;
	const [row] = await db
		.select({
			id: broadcastMessages.id,
			userId: broadcastMessages.userId,
			body: broadcastMessages.body,
			createdAt: broadcastMessages.createdAt,
			name: user.name,
			customName: user.customName
		})
		.from(broadcastMessages)
		.leftJoin(user, eq(user.id, broadcastMessages.userId))
		.where(
			and(
				eq(broadcastMessages.broadcastId, broadcastId),
				eq(broadcastMessages.id, pinnedMessageId),
				isNull(broadcastMessages.deletedAt)
			)
		)
		.limit(1);
	if (!row) return null;
	return {
		id: row.id,
		userId: row.userId,
		name: row.userId ? resolveDisplayName(row.customName, row.name) : 'Гость',
		body: row.body,
		createdAt: row.createdAt.toISOString()
	};
}

/** Pinned message as it was at a replay program second (uses the pin/unpin journal). */
export async function loadPinnedBroadcastMessageAtProgramTime(
	broadcastId: string,
	startedAt: Date | string | null | undefined,
	currentPinnedMessageId: string | null | undefined,
	programTimeSeconds: number
): Promise<ChatPinnedMessage | null> {
	const events = await db
		.select({
			id: broadcastPinEvents.id,
			messageId: broadcastPinEvents.messageId,
			action: broadcastPinEvents.action,
			createdAt: broadcastPinEvents.createdAt
		})
		.from(broadcastPinEvents)
		.where(eq(broadcastPinEvents.broadcastId, broadcastId));
	const resolved = resolvePinnedMessageIdAtProgramTime(events, startedAt, programTimeSeconds);
	if (resolved.hasEvent) {
		return resolved.messageId ? loadPinnedBroadcastMessage(broadcastId, resolved.messageId) : null;
	}
	// Legacy broadcasts predate the journal: keep the old current-pin fallback.
	const legacy = await loadPinnedBroadcastMessage(broadcastId, currentPinnedMessageId);
	if (!legacy) return null;
	return isChatMessageVisibleAtProgramTime(legacy, startedAt, programTimeSeconds) ? legacy : null;
}

export async function setBroadcastPinnedMessage(
	broadcastId: string,
	messageId: string | null,
	actorUserId: string | null = null
): Promise<boolean> {
	if (messageId !== null) {
		const [target] = await db
			.select({ id: broadcastMessages.id })
			.from(broadcastMessages)
			.where(
				and(
					eq(broadcastMessages.broadcastId, broadcastId),
					eq(broadcastMessages.id, messageId),
					isNull(broadcastMessages.deletedAt)
				)
			)
			.limit(1);
		if (!target) return false;
	}
	const [previous] = await db
		.select({ pinnedMessageId: broadcasts.pinnedMessageId })
		.from(broadcasts)
		.where(eq(broadcasts.id, broadcastId))
		.limit(1);
	if (!previous || previous.pinnedMessageId === messageId) return Boolean(previous);
	await db.transaction(async (tx) => {
		await tx
			.update(broadcasts)
			.set({ pinnedMessageId: messageId, updatedAt: new Date() })
			.where(eq(broadcasts.id, broadcastId));
		await tx.insert(broadcastPinEvents).values({
			broadcastId,
			messageId: messageId ?? previous.pinnedMessageId,
			action: messageId === null ? 'unpin' : 'pin',
			actorUserId
		});
	});
	invalidateActiveBroadcastCache(broadcastId);
	return true;
}

export interface ListMessagesOptions {
	/** Recorded replay only: count reactions created strictly before this instant. */
	reactionsBefore?: Date;
	/** Include messages edited after this instant (for live poll convergence). */
	editedAfter?: Date;
}

export async function listMessages(
	broadcastId: string,
	startedAt: Date | null,
	afterCreatedAt?: Date,
	viewerUserId?: string | null,
	limit = CHAT_PAGE_SIZE,
	beforeCreatedAt?: Date,
	afterId?: string,
	beforeId?: string,
	options: ListMessagesOptions = {}
): Promise<ChatMessage[]> {
	const afterCond = afterCreatedAt
		? afterId
			? or(
					gt(broadcastMessages.createdAt, afterCreatedAt),
					and(eq(broadcastMessages.createdAt, afterCreatedAt), gt(broadcastMessages.id, afterId))
				)
			: gt(broadcastMessages.createdAt, afterCreatedAt)
		: undefined;
	const editedCond = options.editedAfter
		? and(
				isNotNull(broadcastMessages.editedAt),
				gt(broadcastMessages.editedAt, options.editedAfter)
			)
		: undefined;
	const afterOrEdited = editedCond
		? afterCond
			? or(afterCond, editedCond)
			: editedCond
		: afterCond;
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
			taggedMomentKeys: broadcastMessages.taggedMomentKeys,
			editedAt: broadcastMessages.editedAt,
			stickerId: broadcastMessages.stickerId,
			gifId: broadcastMessages.gifId,
			offsetSeconds: broadcastMessages.offsetSeconds,
			createdAt: broadcastMessages.createdAt,
			name: user.name,
			customName: user.customName,
			role: user.role,
			image: user.image,
			customAvatar: user.customAvatar,
			telegramAvatar: user.telegramAvatar,
			discordAvatar: user.discordAvatar
		})
		.from(broadcastMessages)
		.leftJoin(user, eq(user.id, broadcastMessages.userId))
		.where(
			and(
				eq(broadcastMessages.broadcastId, broadcastId),
				isNull(broadcastMessages.deletedAt),
				afterOrEdited,
				beforeCond
			)
		)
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
					.where(
						and(
							inArray(broadcastReactions.messageId, messageIds),
							options.reactionsBefore
								? lt(broadcastReactions.createdAt, options.reactionsBefore)
								: undefined
						)
					)
					.groupBy(broadcastReactions.messageId, broadcastReactions.emoji)
			: Promise.resolve([]),
		viewerUserId && messageIds.length
			? db
					.select({ messageId: broadcastReactions.messageId, emoji: broadcastReactions.emoji })
					.from(broadcastReactions)
					.where(
						and(
							inArray(broadcastReactions.messageId, messageIds),
							eq(broadcastReactions.userId, viewerUserId),
							options.reactionsBefore
								? lt(broadcastReactions.createdAt, options.reactionsBefore)
								: undefined
						)
					)
			: Promise.resolve([]),
		replyToIds.length
			? db
					.select({
						id: broadcastMessages.id,
						userId: broadcastMessages.userId,
						name: user.name,
						customName: user.customName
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
	const [summaries, stickerMap, gifMap] = await Promise.all([
		getSubscriptionSummaries(userIds),
		loadBroadcastStickerMap(
			rows.map((row) => row.stickerId).filter((id): id is string => Boolean(id))
		),
		loadBroadcastGifMap(rows.map((row) => row.gifId).filter((id): id is string => Boolean(id)))
	]);
	const orderedRows = isForward ? rows : rows.reverse();
	return orderedRows.map((row) => {
		const summary = summaries.get(row.userId ?? '');
		const replyTarget = row.replyToId ? replyTargetById.get(row.replyToId) : undefined;
		const resolvedReplyToName = row.replyToId
			? replyTarget?.userId
				? resolveDisplayName(replyTarget.customName, replyTarget.name)
				: 'Гость'
			: null;
		return {
			id: row.id,
			userId: row.userId,
			name: resolveDisplayName(row.customName, row.name),
			role: row.role ?? 'user',
			avatar: resolveAvatar(row.customAvatar, row.image, row.telegramAvatar, row.discordAvatar),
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
			taggedMomentKeys: row.taggedMomentKeys ?? [],
			editedAt: row.editedAt,
			sticker: row.stickerId ? (stickerMap.get(row.stickerId) ?? null) : null,
			gif: row.gifId ? (gifMap.get(row.gifId) ?? null) : null,
			offsetSeconds:
				row.offsetSeconds ??
				(startedAt
					? Math.max(0, Math.round((row.createdAt.getTime() - startedAt.getTime()) / 1000))
					: 0),
			subscription: chatSubscriptionStatus(summary),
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
	| { message: null; error: 'rate_limited' | 'reply_not_found' }
	| { message: null; error: 'muted'; mute: MyChatMute }
	| { message: null; error: 'slow_mode'; retryAfterSeconds: number };

export async function addMessage(
	broadcastId: string,
	userId: string,
	body: string,
	currentHost?: string,
	replyToId?: string,
	taggedIllustrationIds: string[] = [],
	offsetSeconds = 0,
	options: {
		slowModeSeconds?: number;
		bypassLimits?: boolean;
		endedAt?: Date | null;
		taggedMomentKeys?: string[];
		stickerId?: string | null;
		gifId?: string | null;
	} = {}
): Promise<AddMessageResult> {
	if (!options.bypassLimits) {
		const activeMute = await getMyBroadcastMute(broadcastId, userId, options.endedAt ?? null);
		if (activeMute) {
			return { message: null, error: 'muted', mute: activeMute };
		}
	}

	let replyToName: string | null = null;
	let replyToBody: string | null = null;
	if (replyToId) {
		const [target] = await db
			.select({
				body: broadcastMessages.body,
				userId: broadcastMessages.userId,
				name: user.name,
				customName: user.customName
			})
			.from(broadcastMessages)
			.leftJoin(user, eq(user.id, broadcastMessages.userId))
			.where(
				and(
					eq(broadcastMessages.id, replyToId),
					eq(broadcastMessages.broadcastId, broadcastId),
					isNull(broadcastMessages.deletedAt)
				)
			)
			.limit(1);
		if (!target) return { message: null, error: 'reply_not_found' };
		replyToName = target.userId ? resolveDisplayName(target.customName, target.name) : 'Гость';
		replyToBody = target.body;
	}
	const link = body.match(/https?:\/\/[^\s<>"']+/i)?.[0] ?? null;

	const slowMode = !options.bypassLimits ? (options.slowModeSeconds ?? 0) : 0;
	const txResult = await db.transaction(async (tx) => {
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtext(${broadcastId}), hashtext(${userId}))`
		);
		const now = new Date();
		if (slowMode > 0) {
			const [latestRow] = await tx
				.select({ createdAt: broadcastMessages.createdAt })
				.from(broadcastMessages)
				.where(
					and(eq(broadcastMessages.broadcastId, broadcastId), eq(broadcastMessages.userId, userId))
				)
				.orderBy(desc(broadcastMessages.createdAt))
				.limit(1);
			const remaining = slowModeRemainingSeconds(latestRow?.createdAt ?? null, slowMode, now);
			if (remaining > 0) {
				return { kind: 'slow_mode' as const, retryAfterSeconds: remaining };
			}
		}
		const since = new Date(now.getTime() - CHAT_RATE_WINDOW_MS);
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
			return { kind: 'rate_limited' as const };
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
				linkTitle: null,
				linkDescription: null,
				linkImage: null,
				taggedIllustrationIds,
				taggedMomentKeys: options.taggedMomentKeys ?? [],
				stickerId: options.stickerId ?? null,
				gifId: options.gifId ?? null,
				offsetSeconds: Math.max(0, Math.round(offsetSeconds))
			})
			.returning({ id: broadcastMessages.id, createdAt: broadcastMessages.createdAt });
		if (!row) return { kind: 'rate_limited' as const };
		return { kind: 'ok' as const, row };
	});

	if (txResult.kind === 'slow_mode') {
		return { message: null, error: 'slow_mode', retryAfterSeconds: txResult.retryAfterSeconds };
	}
	if (txResult.kind === 'rate_limited') {
		return { message: null, error: 'rate_limited' };
	}
	const inserted = txResult.row;
	const [stickerMap, gifMap] = await Promise.all([
		loadBroadcastStickerMap(options.stickerId ? [options.stickerId] : []),
		loadBroadcastGifMap(options.gifId ? [options.gifId] : [])
	]);
	const [[profile], summary, preview] = await Promise.all([
		db
			.select({
				name: user.name,
				customName: user.customName,
				role: user.role,
				image: user.image,
				customAvatar: user.customAvatar,
				telegramAvatar: user.telegramAvatar,
				discordAvatar: user.discordAvatar
			})
			.from(user)
			.where(eq(user.id, userId))
			.limit(1),
		getSubscriptionSummary(userId),
		link ? fetchLinkPreview(link, currentHost) : Promise.resolve(null)
	]);
	if (preview && (preview.title || preview.description || preview.image)) {
		await db
			.update(broadcastMessages)
			.set({
				linkTitle: preview.title ?? null,
				linkDescription: preview.description ?? null,
				linkImage: preview.image ?? null
			})
			.where(eq(broadcastMessages.id, inserted.id))
			.catch(() => {});
	}
	await notifyBroadcastChatMentions({
		broadcastId,
		messageId: inserted.id,
		body,
		senderId: userId,
		senderName: resolveDisplayName(profile?.customName, profile?.name)
	});
	return {
		error: null,
		message: {
			id: inserted.id,
			userId,
			name: resolveDisplayName(profile?.customName, profile?.name),
			role: profile?.role ?? 'user',
			avatar: resolveAvatar(
				profile?.customAvatar,
				profile?.image,
				profile?.telegramAvatar,
				profile?.discordAvatar
			),
			body,
			createdAt: inserted.createdAt,
			offsetSeconds: Math.max(0, Math.round(offsetSeconds)),
			subscription: chatSubscriptionStatus(summary),
			replyToId: replyToId ?? null,
			replyToName,
			replyToBody,
			linkUrl: link,
			linkTitle: preview?.title ?? null,
			linkDescription: preview?.description ?? null,
			linkImage: preview?.image ?? null,
			taggedIllustrationIds,
			taggedMomentKeys: options.taggedMomentKeys ?? [],
			editedAt: null,
			sticker: options.stickerId ? (stickerMap.get(options.stickerId) ?? null) : null,
			gif: options.gifId ? (gifMap.get(options.gifId) ?? null) : null,
			reactions: {},
			myReaction: null
		}
	};
}
