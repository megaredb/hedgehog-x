import { normalizeMostReplayedScores } from '$lib/entities/analytics';
import type { BroadcastReplayTimeline } from './replay';

export const REPLAY_MOST_REPLAYED_BUCKETS = 100;

/**
 * Map chapter listening heatmaps to the replay's actual program scale.
 * Pauses stay empty (weight 0); played ranges use the replay playback rate.
 */
export function buildReplayMostReplayedBuckets(
	timeline: BroadcastReplayTimeline,
	chapterBucketsByItemId: ReadonlyMap<string, readonly number[] | null>
): number[] | null {
	const duration = timeline.programDurationSeconds;
	if (!(duration > 0) || timeline.segments.length === 0) return null;
	const weights = Array.from({ length: REPLAY_MOST_REPLAYED_BUCKETS }, () => 0);
	let hasData = false;
	for (let index = 0; index < REPLAY_MOST_REPLAYED_BUCKETS; index++) {
		const programTime = ((index + 0.5) / REPLAY_MOST_REPLAYED_BUCKETS) * duration;
		const segment = timeline.segments.find(
			(candidate) =>
				programTime >= candidate.programStartSeconds && programTime < candidate.programEndSeconds
		);
		if (!segment) continue;
		const source = chapterBucketsByItemId.get(segment.itemId);
		if (!source || source.length !== REPLAY_MOST_REPLAYED_BUCKETS) continue;
		const audioSeconds = Math.max(
			segment.audioStartSeconds,
			Math.min(
				segment.audioEndSeconds,
				segment.audioStartSeconds +
					(programTime - segment.programStartSeconds) * segment.playbackRate
			)
		);
		const itemDuration = Math.max(1, segment.item.durationSeconds);
		const sourceIndex = Math.max(
			0,
			Math.min(
				REPLAY_MOST_REPLAYED_BUCKETS - 1,
				Math.floor((audioSeconds / itemDuration) * REPLAY_MOST_REPLAYED_BUCKETS)
			)
		);
		weights[index] = Number(source[sourceIndex]) || 0;
		if (weights[index] > 0) hasData = true;
	}
	return hasData ? normalizeMostReplayedScores(weights) : null;
}
