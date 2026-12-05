import { error, json } from '@sveltejs/kit';
import { canManageCommunityBroadcast } from '$lib/server/subscription-access';
import {
	canManageBroadcast,
	loadBroadcastState,
	markBroadcastEnded,
	markBroadcastStarted,
	setBroadcastChatEnabled,
	setBroadcastIllustration,
	setBroadcastPlayback
} from '$lib/server/broadcasts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ params, locals, request }) => {
	const currentUser = locals.user;
	if (!currentUser) throw error(401, 'Требуется вход');
	if (!(await canManageCommunityBroadcast(currentUser.id, currentUser.role))) {
		throw error(403, 'Нужна активная подписка');
	}
	const state = await loadBroadcastState(params.id ?? '');
	if (!state) throw error(404, 'Трансляция не найдена');
	if (!canManageBroadcast(currentUser, state)) throw error(403, 'Недостаточно прав');
	if (state.endedAt) throw error(400, 'Трансляция уже завершена');

	const payload = (await request.json().catch(() => null)) as {
		action?: string;
		positionSeconds?: number;
		playing?: boolean;
		illustrationId?: string | null;
		enabled?: boolean;
	} | null;
	if (!payload?.action) throw error(400, 'Не указано действие');

	switch (payload.action) {
		case 'start': {
			await markBroadcastStarted(state.id);
			break;
		}
		case 'end': {
			await markBroadcastEnded(state.id);
			break;
		}
		case 'seek': {
			const position = Number(payload.positionSeconds);
			if (!Number.isFinite(position)) throw error(400, 'Некорректная позиция');
			await setBroadcastPlayback(state.id, position, Boolean(payload.playing));
			break;
		}
		case 'illustration': {
			const illustrationId =
				typeof payload.illustrationId === 'string' && payload.illustrationId.length <= 128
					? payload.illustrationId
					: null;
			const updated = await setBroadcastIllustration(state.id, illustrationId);
			if (!updated) throw error(400, 'Иллюстрация не найдена');
			break;
		}
		case 'chat': {
			await setBroadcastChatEnabled(state.id, payload.enabled !== false);
			break;
		}
		default:
			throw error(400, 'Неизвестное действие');
	}

	const updated = await loadBroadcastState(state.id);
	return json(
		{ ok: true, broadcast: updated },
		{ headers: { 'Cache-Control': 'private, no-store' } }
	);
};
