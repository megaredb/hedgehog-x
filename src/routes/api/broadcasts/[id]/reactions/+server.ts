import { error, json } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { broadcastMessages } from '$lib/server/db/schema';
import {
	broadcastKind,
	canManageBroadcast,
	CHAT_RATE_WINDOW_MS,
	getMyBroadcastMute,
	hasBroadcastAccess,
	isBroadcastChatOpen,
	syncBroadcast
} from '$lib/server/broadcasts';
import { toggleBroadcastReaction } from '$lib/server/broadcast-reactions';
import { assertBroadcastVisible } from '$lib/server/broadcast-visibility';
import { getBroadcastReactionEmojis } from '$lib/server/broadcast-chat-assets';
import { jsonError } from '$lib/server/http-json';
import { requireJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const reactionBodySchema = z.looseObject({
	messageId: z.unknown().optional(),
	emoji: z.unknown().optional()
});

export const POST: RequestHandler = async ({ params, locals, request }) => {
	const currentUser = locals.user;
	if (!currentUser) throw error(401, 'Требуется вход');
	if (!(await hasBroadcastAccess(currentUser))) throw error(403, 'Нужна подписка');
	const state = await syncBroadcast(params.id ?? '');
	if (!state) throw error(404, 'Трансляция не найдена');
	assertBroadcastVisible(currentUser, state);
	if (!state.chatEnabled) throw error(403, 'Чат отключён');
	const kind = broadcastKind(state);
	if (kind !== 'live' && !(kind === 'scheduled' && isBroadcastChatOpen(state))) {
		throw error(409, 'Реакции доступны только во время трансляции');
	}
	const mayManage = canManageBroadcast(currentUser, state);
	if (!mayManage) {
		const activeMute = await getMyBroadcastMute(state.id, currentUser.id, state.endedAt);
		if (activeMute) {
			return jsonError(403, 'muted', 'Вы ограничены в чате этой трансляции', {
				legacyError: 'muted',
				extra: { mute: activeMute }
			});
		}
	}
	const payload = await requireJsonBody(request, reactionBodySchema);
	const messageId = typeof payload.messageId === 'string' ? payload.messageId : '';
	const emoji = typeof payload.emoji === 'string' ? payload.emoji : '';
	const allowedEmojis = new Set(await getBroadcastReactionEmojis());
	if (!messageId || !allowedEmojis.has(emoji)) throw error(400, 'Некорректная реакция');
	const [message] = await db
		.select({ id: broadcastMessages.id, userId: broadcastMessages.userId })
		.from(broadcastMessages)
		.where(
			and(
				eq(broadcastMessages.id, messageId),
				eq(broadcastMessages.broadcastId, state.id),
				isNull(broadcastMessages.deletedAt)
			)
		)
		.limit(1);
	if (!message) throw error(404, 'Сообщение не найдено');
	if (message.userId === currentUser.id) throw error(403, 'Нельзя реагировать на своё сообщение');
	// Same CHAT_RATE_LIMIT window and advisory xact lock as addMessage; the
	// toggle itself is serialized and idempotent inside the transaction.
	const result = await toggleBroadcastReaction(state.id, messageId, currentUser.id, emoji, {
		bypassLimits: mayManage
	});
	if (!result.ok) {
		return jsonError(429, 'rate_limited', 'Слишком много реакций, подождите немного', {
			legacyError: 'rate_limited',
			headers: { 'Retry-After': String(Math.ceil(CHAT_RATE_WINDOW_MS / 1000)) }
		});
	}
	return json(
		{ reactions: result.reactions, myReaction: result.myReaction },
		{ headers: { 'Cache-Control': 'private, no-store' } }
	);
};
