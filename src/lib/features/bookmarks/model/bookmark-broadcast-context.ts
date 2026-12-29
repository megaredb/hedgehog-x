import {
	buildBroadcastProgressMarkers,
	buildBroadcastReplayProgramBar,
	buildBroadcastReplayTimeline,
	replayTrackMetaForSegment,
	type BroadcastReplayTrackMeta,
	type BroadcastState
} from '$lib/entities/broadcast';

export interface BookmarkBroadcastContext {
	programTimeSeconds: number | null;
	programContext: (BroadcastReplayTrackMeta & { chapterTitle: string | null }) | null;
}

interface ContextBookmark {
	id: string;
	chapterId: string;
	versionId?: string | null;
	broadcastItemId?: string | null;
	timestampSeconds: number;
	endTimestampSeconds?: number | null;
	note?: string | null;
}

/**
 * Resolves a replay bookmark's program-time position and its exact occurrence context.
 * Uses the same progress-marker mapping as the broadcast page, so reordered/repeated
 * chapters always resolve through the bookmark's broadcastItemId when available.
 */
export function resolveReplayBookmarkContexts(
	state: BroadcastState,
	bookmarks: readonly ContextBookmark[]
): Map<string, BookmarkBroadcastContext> {
	const result = new Map<string, BookmarkBroadcastContext>();
	if (bookmarks.length === 0) return result;
	const timeline = buildBroadcastReplayTimeline(state);
	const bar = buildBroadcastReplayProgramBar(timeline, state.id);
	const inputs = bookmarks.map((bookmark) => ({
		id: bookmark.id,
		chapterId: bookmark.chapterId,
		versionId: bookmark.versionId ?? null,
		broadcastItemId: bookmark.broadcastItemId ?? null,
		timestampSeconds: bookmark.timestampSeconds,
		endTimestampSeconds: bookmark.endTimestampSeconds ?? null,
		note: bookmark.note ?? null
	}));
	const markers = buildBroadcastProgressMarkers({
		bar,
		items: state.items,
		bookmarks: inputs
	}).filter((marker) => marker.kind === 'bookmark');
	for (const bookmark of bookmarks) {
		const ownMarkers = markers
			.filter((marker) => marker.sourceId === bookmark.id)
			.sort((a, b) => a.programTimeSeconds - b.programTimeSeconds);
		const marker = ownMarkers[0];
		if (!marker) {
			result.set(bookmark.id, { programTimeSeconds: null, programContext: null });
			continue;
		}
		const segment = timeline.segments.find(
			(candidate) =>
				marker.programTimeSeconds >= candidate.programStartSeconds &&
				marker.programTimeSeconds <= candidate.programEndSeconds
		);
		result.set(bookmark.id, {
			programTimeSeconds: marker.programTimeSeconds,
			programContext: segment
				? {
						...replayTrackMetaForSegment(segment, timeline.programDurationSeconds),
						chapterTitle: segment.item.title
					}
				: null
		});
	}
	return result;
}
