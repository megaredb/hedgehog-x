import { json } from '@sveltejs/kit';
import {
	activeBroadcastParticipants,
	activeListenerCount,
	broadcastKind,
	loadActiveBroadcast
} from '$lib/server/broadcasts';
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
		locals.user ? activeBroadcastParticipants(state.id, now) : Promise.resolve([])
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
