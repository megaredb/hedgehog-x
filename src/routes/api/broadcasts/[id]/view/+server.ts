import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { assertBroadcastVisible } from '$lib/server/broadcast-visibility';
import {
	broadcastKind,
	canReplay,
	hasBroadcastAccess,
	recordBroadcastView,
	syncBroadcast
} from '$lib/server/broadcasts';
import { requireJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const viewBodySchema = z.looseObject({ kind: z.unknown().optional() });

export const POST: RequestHandler = async ({ params, locals, request }) => {
	if (!locals.user) throw error(401, 'Требуется вход');
	if (!(await hasBroadcastAccess(locals.user))) throw error(403, 'Нужна подписка');
	const state = await syncBroadcast(params.id ?? '');
	if (!state) throw error(404, 'Трансляция не найдена');
	assertBroadcastVisible(locals.user, state);
	const body = await requireJsonBody(request, viewBodySchema);
	const kind = body.kind === 'replay' ? 'replay' : 'live';
	if (kind === 'live' && broadcastKind(state) !== 'live') throw error(409, 'Трансляция не идёт');
	if (kind === 'replay' && !canReplay(state)) throw error(404, 'Запись недоступна');
	await recordBroadcastView(state.id, locals.user.id, kind);
	return json({ ok: true });
};
