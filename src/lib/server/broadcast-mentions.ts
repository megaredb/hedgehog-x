import { and, eq, gt, inArray, isNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcastListeners, broadcasts } from '$lib/server/db';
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
export async function notifyBroadcastChatMentions(input: {
	broadcastId: string;
	messageId: string;
	body: string;
	senderId: string;
	senderName: string;
}): Promise<number> {
	try {
		const candidates = await broadcastMentionableParticipants(input.broadcastId);
		const mentioned = candidates.filter(
			(user) => user.id !== input.senderId && messageMentionsName(input.body, user.name)
		);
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
			dedupeKey: 'chat_mention:' + input.messageId,
			recipientIds
		});
	} catch (error) {
		log.warn('Broadcast chat mention notification failed', error);
		return 0;
	}
}
