import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import {
	broadcastKind,
	canReplay,
	hasBroadcastAccess,
	loadBroadcastProgress,
	saveBroadcastProgress,
	syncBroadcast
} from '$lib/server/broadcasts';
import { assertBroadcastVisible } from '$lib/server/broadcast-visibility';
import { requireJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const progressBodySchema = z.looseObject({
	positionSeconds: z.unknown().optional(),
	kind: z.unknown().optional(),
	isCompleted: z.unknown().optional()
});

function requireUser(locals: App.Locals) {
	if (!locals.user) throw error(401, 'Требуется вход');
	return locals.user;
}

export const GET: RequestHandler = async ({ params, locals }) => {
	const user = requireUser(locals);
	if (!(await hasBroadcastAccess(user))) throw error(403, 'Нужна подписка');
	const broadcastId = params.id ?? '';
	const state = await syncBroadcast(broadcastId);
	if (!state) throw error(404, 'Трансляция не найдена');
	assertBroadcastVisible(user, state);
	const progress = await loadBroadcastProgress(user.id, broadcastId);
	return json(
		{
			progress: progress
				? {
						...progress,
						updatedAt: progress.updatedAt.toISOString()
					}
				: null
		},
		{ headers: { 'cache-control': 'no-store' } }
	);
};

export const POST: RequestHandler = async ({ params, locals, request }) => {
	const user = requireUser(locals);
	if (!(await hasBroadcastAccess(user))) throw error(403, 'Нужна подписка');
	const broadcastId = params.id ?? '';
	const state = await syncBroadcast(broadcastId);
	if (!state) throw error(404, 'Трансляция не найдена');
	assertBroadcastVisible(user, state);
	const currentKind = broadcastKind(state);
	if (currentKind !== 'live' && !canReplay(state)) throw error(409, 'Трансляция недоступна');

	const body = await requireJsonBody(request, progressBodySchema);
	const position = Number(body.positionSeconds);
	const kind = body.kind === 'live' ? 'live' : 'replay';
	if (!Number.isFinite(position) || position < 0) throw error(400, 'Некорректная позиция');
	const replayMaxPosition = Math.max(
		state.programDurationSeconds,
		...state.segments.map((segment) => segment.programEndSeconds ?? 0)
	);
	const maxPosition = Math.max(
		0,
		Math.ceil(kind === 'replay' ? replayMaxPosition : state.durationSeconds)
	);
	const clampedPosition = Math.min(Math.max(0, Math.floor(position)), maxPosition);
	await saveBroadcastProgress({
		userId: user.id,
		broadcastId,
		kind,
		positionSeconds: clampedPosition,
		isCompleted: body.isCompleted === true
	});
	return json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
};
