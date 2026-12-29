import { error, json } from '@sveltejs/kit';
import { assertBroadcastVisible } from '$lib/server/broadcast-visibility';
import {
	broadcastKind,
	canReplay,
	hasBroadcastAccess,
	syncBroadcast
} from '$lib/server/broadcasts';
import {
	buildBroadcastReplayTimeline,
	buildReplayMostReplayedBuckets
} from '$lib/entities/broadcast';
import { getMostReplayed } from '$lib/server/listening-heatmap';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const currentUser = locals.user;
	if (!currentUser) throw error(401, 'Требуется вход');
	if (!(await hasBroadcastAccess(currentUser))) throw error(403, 'Нужна подписка');
	const state = await syncBroadcast(params.id ?? '');
	if (!state) throw error(404, 'Трансляция не найдена');
	assertBroadcastVisible(currentUser, state);
	if (broadcastKind(state) !== 'published' || !canReplay(state)) {
		return json({ buckets: null, sessionCount: 0 }, { status: 404 });
	}
	const timeline = buildBroadcastReplayTimeline(state);
	const itemById = new Map(timeline.segments.map((segment) => [segment.itemId, segment.item]));
	const bucketsByItem = new Map<string, number[] | null>();
	let sessionCount = 0;
	await Promise.all(
		[...itemById.values()].map(async (item) => {
			const result = await getMostReplayed(item.chapterId, item.versionId || 'default');
			bucketsByItem.set(item.id, result.buckets);
			sessionCount = Math.max(sessionCount, result.sessionCount);
		})
	);
	const buckets = buildReplayMostReplayedBuckets(timeline, bucketsByItem);
	return json(
		{ buckets, sessionCount },
		{ headers: { 'cache-control': 'private, max-age=60, stale-while-revalidate=120' } }
	);
};
