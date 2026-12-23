import { json } from '@sveltejs/kit';
import { activeListenerCount, broadcastKind, loadActiveBroadcast } from '$lib/server/broadcasts';
import { activeBroadcastParticipantsForViewer } from '$lib/server/broadcast-audience';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	const now = new Date();
	const state = await loadActiveBroadcast(now);
	if (!state) {
		return json(
			{ broadcast: null, serverNow: now.toISOString() },
			{ headers: { 'Cache-Control': 'private, no-store' } }
		);
	}
	const [listeners, participants] = await Promise.all([
		activeListenerCount(state.id, now),
		// Participants (names/avatars/premium flags) follow the same access gate
		// as /api/broadcasts/[id]/state; only the aggregate count is public.
		activeBroadcastParticipantsForViewer(locals.user, state.id, now)
	]);
	return json(
		{
			broadcast: {
				id: state.id,
				title: state.title,
				coverUrl: state.coverUrl,
				scheduledStartAt: state.scheduledStartAt.toISOString(),
				startedAt: state.startedAt?.toISOString() ?? null,
				endedAt: state.endedAt?.toISOString() ?? null,
				publishedAt: state.publishedAt?.toISOString() ?? null,
				kind: broadcastKind(state, now),
				hostUserId: state.hostUserId,
				hostName: state.hostName,
				versionId: state.versionId,
				versionTitle: state.versionTitle,
				listeners,
				participants
			},
			serverNow: now.toISOString()
		},
		{ headers: { 'Cache-Control': 'private, no-store' } }
	);
};
