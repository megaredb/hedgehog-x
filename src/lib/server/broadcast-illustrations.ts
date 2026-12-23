import {
	broadcastKind,
	buildBroadcastSequentialTimeline,
	getBroadcastTimelineItems,
	type BroadcastState
} from '$lib/entities/broadcast/domain';
import {
	broadcastIllustrationProgramTimeForLocal,
	buildBroadcastIllustration,
	type BroadcastIllustration
} from '$lib/entities/broadcast/illustrations';
import { buildBroadcastReplayTimeline } from '$lib/entities/broadcast/replay';
import { getChapterIllustrationMoments } from '$lib/server/moments';
import { loadBroadcastState } from '$lib/server/broadcast-state';

export async function getChapterIllustrations(chapterId: string, versionId = 'default') {
	return getChapterIllustrationMoments(chapterId, versionId);
}

/**
 * Illustrations for every item of the broadcast program. Each row keeps the chapter-moment id
 * (for existing message tags/activeIllustrationId) plus a unique UI key, the broadcast item
 * snapshot (itemId/chapterId/versionId), the local audio offset in showAtSeconds and separate
 * derived program times. Legacy single/empty-item broadcasts use the synthetic legacy item.
 */
export async function getBroadcastIllustrations(
	broadcastId: string,
	providedState?: BroadcastState
): Promise<BroadcastIllustration[]> {
	const state = providedState ?? (await loadBroadcastState(broadcastId));
	if (!state) return [];
	const items = getBroadcastTimelineItems(state);
	const slots = buildBroadcastSequentialTimeline(items);
	const isPublished = broadcastKind(state) === 'published';
	const replayTimeline = isPublished ? buildBroadcastReplayTimeline(state) : null;

	const groups = await Promise.all(
		slots.map(async (slot) => {
			const moments = await getChapterIllustrationMoments(
				slot.item.chapterId,
				slot.item.versionId || 'default'
			);
			return moments.map((moment, index) => {
				const planProgramTime = slot.programStartSeconds + Math.max(0, moment.showAtSeconds);
				const actualProgramTime =
					isPublished && replayTimeline
						? broadcastIllustrationProgramTimeForLocal(
								replayTimeline,
								slot.item.id || null,
								moment.showAtSeconds
							)
						: null;
				return buildBroadcastIllustration(
					slot.item,
					slot.itemIndex,
					slot.programStartSeconds,
					moment,
					{
						ordinal: index,
						programTimeSeconds: actualProgramTime ?? planProgramTime
					}
				);
			});
		})
	);
	return groups.flat();
}
