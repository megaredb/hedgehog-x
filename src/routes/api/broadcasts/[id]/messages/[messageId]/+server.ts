import { error, json } from '@sveltejs/kit';
import { canManageCommunityBroadcast } from '$lib/server/subscription-access';
import {
	canManageBroadcast,
	deleteBroadcastMessage,
	loadBroadcastState
} from '$lib/server/broadcasts';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = async ({ params, locals }) => {
	const currentUser = locals.user;
	if (!currentUser) throw error(401, 'Требуется вход');
	if (!(await canManageCommunityBroadcast(currentUser.id, currentUser.role))) {
		throw error(403, 'Нужна активная подписка');
	}
	const state = await loadBroadcastState(params.id ?? '');
	if (!state) throw error(404, 'Трансляция не найдена');
	if (!canManageBroadcast(currentUser, state)) throw error(403, 'Недостаточно прав');
	const messageId = params.messageId ?? '';
	const deleted = await deleteBroadcastMessage(state.id, messageId, currentUser.id);
	if (!deleted) throw error(404, 'Сообщение не найдено');
	return json(
		{ ok: true, deletedId: messageId },
		{ headers: { 'Cache-Control': 'private, no-store' } }
	);
};
