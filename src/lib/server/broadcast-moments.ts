import {
	broadcastKind,
	buildBroadcastSequentialTimeline,
	getBroadcastTimelineItems,
	type BroadcastState
} from '$lib/broadcasts/domain';
import { broadcastIllustrationProgramTimeForLocal } from '$lib/broadcasts/illustrations';
import { buildBroadcastProgramMoment, type BroadcastProgramMoment } from '$lib/broadcasts/moments';
import { buildBroadcastReplayTimeline } from '$lib/broadcasts/replay';
import { getChapterMoments } from '$lib/server/moments';
import { loadBroadcastState } from './broadcast-state';

/** All chapter timecodes/moments for every playlist item of a broadcast. */
export async function getBroadcastMoments(
	broadcastId: string,
	providedState?: BroadcastState
): Promise<BroadcastProgramMoment[]> {
	const state = providedState ?? (await loadBroadcastState(broadcastId));
	if (!state) return [];
	const items = getBroadcastTimelineItems(state);
	const slots = buildBroadcastSequentialTimeline(items);
	const isPublished = broadcastKind(state) === 'published';
	const replayTimeline = isPublished ? buildBroadcastReplayTimeline(state) : null;
	const fetchForSlot = new Map<string, ReturnType<typeof getChapterMoments>>();
	const rows = await Promise.all(
		slots.map((slot) => {
			const version = slot.item.versionId || 'default';
			const cacheKey = slot.item.chapterId + '|' + version;
			let promise = fetchForSlot.get(cacheKey);
			if (!promise) {
				promise = getChapterMoments(slot.item.chapterId, version, { fallbackToDefault: true });
				fetchForSlot.set(cacheKey, promise);
			}
			return promise.then((moments) =>
				moments.map((moment, index) => {
					const planProgramTime = slot.programStartSeconds + Math.max(0, moment.timestampSeconds);
					const actualProgramTime =
						isPublished && replayTimeline
							? broadcastIllustrationProgramTimeForLocal(
									replayTimeline,
									slot.item.id || null,
									moment.timestampSeconds
								)
							: null;
					return buildBroadcastProgramMoment(
						slot.item,
						slot.itemIndex,
						slot.programStartSeconds,
						moment,
						{
							ordinal: index,
							programTimeSeconds: actualProgramTime ?? planProgramTime
						}
					);
				})
			);
		})
	);
	return rows.flat();
}
