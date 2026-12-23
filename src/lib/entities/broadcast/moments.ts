import { normalizeVersionId } from '$lib/entities/audio';
import type { BroadcastPlaylistItem } from '$lib/entities/broadcast/domain';
import { broadcastIllustrationKey } from '$lib/entities/broadcast/illustrations';

/** One chapter moment/timecode tied to a broadcast program item (local audio offset). */
export interface BroadcastProgramMoment {
	id: string;
	key: string;
	itemId: string;
	itemIndex: number;
	itemTitle: string;
	volumeTitle: string;
	bookTitle?: string;
	chapterId: string;
	versionId: string;
	title: string;
	/** Local chapter-audio offset; never compare with program time. */
	showAtSeconds: number;
	programStartSeconds: number;
	/** Derived program time for display/navigation. */
	programTimeSeconds: number;
	illustrationId: string | null;
	imageUrl: string | null;
	blurhash: string | null;
	caption: string | null;
	sortOrder: number;
}

/** Program moments share the item/version/moment key shape with broadcast illustrations. */
export const broadcastProgramMomentKey = broadcastIllustrationKey;

export interface BroadcastProgramMomentSource {
	id: string;
	chapterId: string;
	versionId: string;
	title: string;
	timestampSeconds: number;
	illustrationId: string | null;
	sortOrder: number;
	imageUrl: string | null;
	blurhash: string | null;
	caption: string | null;
}

export function buildBroadcastProgramMoment(
	item: BroadcastPlaylistItem,
	itemIndex: number,
	programStartSeconds: number,
	moment: BroadcastProgramMomentSource,
	options: { ordinal?: number; programTimeSeconds?: number } = {}
): BroadcastProgramMoment {
	const showAtSeconds = Number.isFinite(moment.timestampSeconds)
		? Math.max(0, moment.timestampSeconds)
		: 0;
	const programStart = Number.isFinite(programStartSeconds) ? Math.max(0, programStartSeconds) : 0;
	return {
		id: moment.id,
		key: broadcastProgramMomentKey(item.id, item.versionId, moment.id, options.ordinal ?? 0),
		itemId: item.id,
		itemIndex,
		itemTitle: item.title,
		volumeTitle: item.volumeTitle,
		bookTitle: item.bookTitle,
		chapterId: moment.chapterId,
		versionId: moment.versionId || normalizeVersionId(item.versionId),
		title: moment.title,
		showAtSeconds,
		programStartSeconds: programStart,
		programTimeSeconds:
			options.programTimeSeconds !== undefined
				? Math.max(0, options.programTimeSeconds)
				: programStart + showAtSeconds,
		illustrationId: moment.illustrationId,
		imageUrl: moment.imageUrl,
		blurhash: moment.blurhash,
		caption: moment.caption,
		sortOrder: moment.sortOrder
	};
}
