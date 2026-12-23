import { error, json } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { broadcastMessages } from '$lib/server/db/schema';
import {
	canManageBroadcast,
	deleteBroadcastMessage,
	editBroadcastMessage,
	hasBroadcastAccess,
	loadBroadcastState,
	validateChatBodyDetailed
} from '$lib/server/broadcasts';
import { assertBroadcastChatWritable } from '$lib/server/broadcast-chat-policy';
import { requireJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const messageEditSchema = z.looseObject({ body: z.unknown().optional() });

export const DELETE: RequestHandler = async ({ params, locals }) => {
	const currentUser = locals.user;
	if (!currentUser) throw error(401, 'Требуется вход');
	const state = await loadBroadcastState(params.id ?? '');
	if (!state) throw error(404, 'Трансляция не найдена');
	assertBroadcastChatWritable(state);
	const messageId = params.messageId ?? '';
	const canManage = canManageBroadcast(currentUser, state);
	if (!canManage) {
		if (state.endedAt) throw error(403, 'Недостаточно прав');
		const [own] = await db
			.select({ id: broadcastMessages.id })
			.from(broadcastMessages)
			.where(
				and(
					eq(broadcastMessages.id, messageId),
					eq(broadcastMessages.broadcastId, state.id),
					eq(broadcastMessages.userId, currentUser.id),
					isNull(broadcastMessages.deletedAt)
				)
			)
			.limit(1);
		if (!own) throw error(403, 'Недостаточно прав');
	}
	const deleted = await deleteBroadcastMessage(state.id, messageId, currentUser.id);
	if (!deleted) throw error(404, 'Сообщение не найдено');
	return json(
		{ ok: true, deletedId: messageId },
		{ headers: { 'Cache-Control': 'private, no-store' } }
	);
};

export const PATCH: RequestHandler = async ({ params, locals, request, url }) => {
	const currentUser = locals.user;
	if (!currentUser) throw error(401, 'Требуется вход');
	if (!(await hasBroadcastAccess(currentUser))) throw error(403, 'Нужна подписка');
	const state = await loadBroadcastState(params.id ?? '');
	if (!state) throw error(404, 'Трансляция не найдена');
	assertBroadcastChatWritable(state);
	if (state.endedAt)
		throw error(409, 'Сообщение можно редактировать только до завершения трансляции');
	const payload = await requireJsonBody(request, messageEditSchema);
	const validation = validateChatBodyDetailed(payload.body, url.hostname);
	if (validation.error === 'empty') throw error(400, 'Введите сообщение');
	if (validation.error === 'too_long')
		throw error(400, 'Сообщение слишком длинное: максимум 500 символов');
	if (validation.error === 'invalid_link')
		throw error(400, 'Ссылки разрешены только на Telegram, Boosty, Discord или HEDGEHOG.INC');
	const updated = await editBroadcastMessage(
		state.id,
		params.messageId ?? '',
		currentUser.id,
		validation.text,
		url.hostname
	);
	if (!updated.message) throw error(404, 'Сообщение не найдено');
	return json(
		{
			message: {
				...updated.message,
				editedAt: updated.message.editedAt.toISOString()
			}
		},
		{ headers: { 'Cache-Control': 'private, no-store' } }
	);
};
