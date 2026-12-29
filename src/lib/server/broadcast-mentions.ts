import { and, eq, gt, inArray, isNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcastListeners, broadcasts, notifications } from '$lib/server/db';
import { broadcastChatMessageHref, messageMentionsName } from '$lib/entities/broadcast';
import {
	ACTIVE_LISTENER_WINDOW_MS,
	broadcastMentionableParticipants
} from '$lib/server/broadcast-audience';
import { createNotificationCampaign } from '$lib/server/notifications';
import { createLogger } from '$lib/shared/lib/logger';

const log = createLogger('BroadcastMentions');

/**
 * Notify users who were @mentioned in a chat message but are not currently
 * viewing this broadcast on a visible page. The active-viewer counter is the
 * source of truth: active users get the unread mention counter in the Chat tab;
 * everyone else gets an in-app notification and a push with a deep link.
 */
function mentionDedupeKey(messageId: string): string {
	return 'chat_mention:' + messageId;
}

export async function deleteBroadcastChatMentionNotifications(messageId: string): Promise<void> {
	try {
		await db
			.delete(notifications)
			.where(
				and(
					eq(notifications.kind, 'chat_mention'),
					eq(notifications.dedupeKey, mentionDedupeKey(messageId))
				)
			);
	} catch (error) {
		log.warn('Broadcast chat mention notification cleanup failed', error);
	}
}

export async function deleteBroadcastChatMentionNotificationsForMessages(
	messageIds: readonly string[]
): Promise<void> {
	if (messageIds.length === 0) return;
	try {
		await db
			.delete(notifications)
			.where(
				and(
					eq(notifications.kind, 'chat_mention'),
					inArray(notifications.dedupeKey, messageIds.map(mentionDedupeKey))
				)
			);
	} catch (error) {
		log.warn('Broadcast chat mention notification purge failed', error);
	}
}

export async function notifyBroadcastChatMentions(input: {
	broadcastId: string;
	messageId: string;
	body: string;
	senderId: string;
	senderName: string;
	previousBody?: string | null;
}): Promise<number> {
	try {
		const candidates = await broadcastMentionableParticipants(input.broadcastId);
		const mentioned = candidates.filter(
			(user) => user.id !== input.senderId && messageMentionsName(input.body, user.name)
		);
		if (input.previousBody !== undefined && input.previousBody !== input.body) {
			const nowMentioned = new Set(mentioned.map((user) => user.id));
			const removedIds = candidates
				.filter(
					(user) =>
						user.id !== input.senderId &&
						messageMentionsName(input.previousBody, user.name) &&
						!nowMentioned.has(user.id)
				)
				.map((user) => user.id);
			if (removedIds.length > 0) {
				await db
					.delete(notifications)
					.where(
						and(
							eq(notifications.kind, 'chat_mention'),
							eq(notifications.dedupeKey, mentionDedupeKey(input.messageId)),
							inArray(notifications.userId, removedIds)
						)
					);
			}
		}
		if (mentioned.length === 0) return 0;
		const since = new Date(Date.now() - ACTIVE_LISTENER_WINDOW_MS);
		const active = await db
			.select({ userId: broadcastListeners.userId })
			.from(broadcastListeners)
			.where(
				and(
					eq(broadcastListeners.broadcastId, input.broadcastId),
					isNull(broadcastListeners.leftAt),
					gt(broadcastListeners.lastSeenAt, since),
					inArray(
						broadcastListeners.userId,
						mentioned.map((user) => user.id)
					)
				)
			);
		const activeIds = new Set(active.map((row) => row.userId));
		const recipientIds = mentioned.map((user) => user.id).filter((id) => !activeIds.has(id));
		if (recipientIds.length === 0) return 0;
		const [broadcast] = await db
			.select({ title: broadcasts.title, coverUrl: broadcasts.coverUrl })
			.from(broadcasts)
			.where(eq(broadcasts.id, input.broadcastId))
			.limit(1);
		if (!broadcast) return 0;
		const snippet = input.body.trim().slice(0, 300);
		return await createNotificationCampaign({
			kind: 'chat_mention',
			title: ('Вас упомянули в чате — ' + broadcast.title).slice(0, 255),
			body: input.senderName + ': ' + snippet,
			href: broadcastChatMessageHref(input.broadcastId, input.messageId),
			imageUrl: broadcast.coverUrl ?? null,
			dedupeKey: mentionDedupeKey(input.messageId),
			recipientIds
		});
	} catch (error) {
		log.warn('Broadcast chat mention notification failed', error);
		return 0;
	}
}
