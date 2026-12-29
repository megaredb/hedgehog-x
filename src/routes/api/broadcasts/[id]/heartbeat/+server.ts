import { error, json } from '@sveltejs/kit';
import { assertBroadcastVisible } from '$lib/server/broadcast-visibility';
import {
	activeBroadcastParticipants,
	broadcastKind,
	broadcastViewerParticipants,
	hasBroadcastAccess,
	syncBroadcast,
	touchListener,
	touchBroadcastView
} from '$lib/server/broadcasts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	if (!(await hasBroadcastAccess(locals.user))) throw error(403, 'Нужна подписка');
	const state = await syncBroadcast(params.id ?? '');
	if (!state) throw error(404, 'Трансляция не найдена');
	assertBroadcastVisible(locals.user, state);
	const kind = broadcastKind(state);
	if (kind !== 'live' && kind !== 'scheduled' && kind !== 'published')
		throw error(409, 'Трансляция недоступна');
	const listeners = await touchListener(state.id, locals.user.id);
	if (kind === 'live') await touchBroadcastView(state.id, locals.user.id, 'live');
	if (kind === 'published') await touchBroadcastView(state.id, locals.user.id, 'replay');
	const participants =
		kind === 'published'
			? await broadcastViewerParticipants(state.id)
			: await activeBroadcastParticipants(state.id);
	return json(
		{
			ok: true,
			listeners: kind === 'published' ? 0 : listeners,
			participants,
			serverNow: new Date().toISOString()
		},
		{ headers: { 'Cache-Control': 'private, no-store' } }
	);
};
