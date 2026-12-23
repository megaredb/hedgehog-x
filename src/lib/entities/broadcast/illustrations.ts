import { normalizeVersionId } from '$lib/entities/audio';
import {
	normalizeBroadcastPlaybackRate,
	type BroadcastPlaylistItem
} from '$lib/entities/broadcast/domain';
import type { BroadcastReplayTimeline } from '$lib/entities/broadcast/replay';

/** Chapter moment data used as the source for a broadcast illustration. */
export interface BroadcastIllustrationMoment {
	id: string;
	imageUrl: string;
	caption: string | null;
	showAtSeconds: number;
	sortOrder: number;
}

/**
 * Illustration bound to one broadcast item (snapshot id + chapter/version) and its local
 * audio offset. showAtSeconds is always local to the item; program times are separate fields.
 */
export interface BroadcastIllustration {
	id: string;
	key: string;
	itemId: string | null;
	itemIndex: number | null;
	itemTitle?: string;
	volumeTitle?: string;
	bookTitle?: string;
	chapterId: string | null;
	versionId: string | null;
	imageUrl: string;
	caption: string | null;
	/** Local audio offset inside the item. Never compare this with program time. */
	showAtSeconds: number;
	programStartSeconds: number;
	/** Derived program time for display/navigation; not used for spoiler visibility. */
	programTimeSeconds: number;
	sortOrder: number;
	isCover?: boolean;
}

export interface BroadcastIllustrationItemScope {
	itemId: string | null;
	chapterId?: string | null;
	versionId?: string | null;
}

export interface BroadcastIllustrationTimingContext {
	kind: string;
	currentItemId: string | null;
	currentChapterId: string | null;
	currentVersionId: string | null;
	/** Local audio time of the current item (live host/listener). */
	localTimeSeconds: number;
	/** Program time for published replay; local time is used only in the fallback. */
	programTimeSeconds: number;
	items?: readonly BroadcastPlaylistItem[];
	replayTimeline?: BroadcastReplayTimeline | null;
}

function finiteNonNegative(value: number, fallback = 0): number {
	return Number.isFinite(value) ? Math.max(0, value) : fallback;
}

export function broadcastIllustrationKey(
	itemId: string | null | undefined,
	versionId: string | null | undefined,
	momentId: string,
	ordinal = 0
): string {
	return `${itemId || 'legacy'}:${normalizeVersionId(versionId)}:${momentId}:${ordinal}`;
}

export function buildBroadcastIllustration(
	item: BroadcastPlaylistItem,
	itemIndex: number,
	programStartSeconds: number,
	moment: BroadcastIllustrationMoment,
	options: { ordinal?: number; programTimeSeconds?: number } = {}
): BroadcastIllustration {
	const showAtSeconds = finiteNonNegative(moment.showAtSeconds);
	const programStart = finiteNonNegative(programStartSeconds);
	const itemId = item.id || null;
	const versionId = normalizeVersionId(item.versionId);
	return {
		id: moment.id,
		key: broadcastIllustrationKey(itemId, versionId, moment.id, options.ordinal ?? 0),
		itemId,
		itemIndex,
		itemTitle: item.title,
		volumeTitle: item.volumeTitle,
		bookTitle: item.bookTitle,
		chapterId: item.chapterId,
		versionId,
		imageUrl: moment.imageUrl,
		caption: moment.caption,
		showAtSeconds,
		programStartSeconds: programStart,
		programTimeSeconds:
			options.programTimeSeconds !== undefined
				? finiteNonNegative(options.programTimeSeconds)
				: programStart + showAtSeconds,
		sortOrder: moment.sortOrder,
		isCover: false
	};
}

/**
 * Resolves the local audio time of an item at a replay program time.
 * Returns null before the first played segment of the item; after it has played returns the
 * highest played audio position (so already reached moments stay revealed).
 */
export function resolveBroadcastItemLocalTimeAtProgram(
	timeline: BroadcastReplayTimeline,
	itemId: string | null,
	programSeconds: number
): number | null {
	if (!itemId) return null;
	const t = finiteNonNegative(programSeconds);
	const segments = timeline.segments
		.filter((segment) => segment.itemId === itemId)
		.sort((a, b) => a.programStartSeconds - b.programStartSeconds);
	if (segments.length === 0) return null;
	let previousEnd: number | null = null;
	for (const segment of segments) {
		if (t >= segment.programStartSeconds && t < segment.programEndSeconds) {
			const rate = normalizeBroadcastPlaybackRate(segment.playbackRate);
			const local = segment.audioStartSeconds + (t - segment.programStartSeconds) * rate;
			return Math.max(segment.audioStartSeconds, Math.min(segment.audioEndSeconds, local));
		}
		if (segment.programEndSeconds <= t) {
			previousEnd = Math.max(previousEnd ?? 0, segment.audioEndSeconds);
		}
	}
	return previousEnd;
}

/**
 * Program time at which an item-local offset becomes reached in the replay timeline.
 * Returns null when no played segment reaches that local offset.
 */
export function broadcastIllustrationProgramTimeForLocal(
	timeline: BroadcastReplayTimeline,
	itemId: string | null,
	localSeconds: number
): number | null {
	if (!itemId) return null;
	const local = finiteNonNegative(localSeconds);
	for (const segment of timeline.segments) {
		if (segment.itemId !== itemId) continue;
		if (local > segment.audioEndSeconds) continue;
		const rate = normalizeBroadcastPlaybackRate(segment.playbackRate);
		const program =
			segment.programStartSeconds + Math.max(0, local - segment.audioStartSeconds) / rate;
		return Math.max(segment.programStartSeconds, Math.min(segment.programEndSeconds, program));
	}
	return null;
}

/** Whether the image belongs to the item described by scope (legacy fallback by chapter/version). */
export function isBroadcastIllustrationForItem(
	image: BroadcastIllustration,
	scope: BroadcastIllustrationItemScope
): boolean {
	if (image.isCover) return false;
	if (image.itemId && scope.itemId) return image.itemId === scope.itemId;
	if (!image.chapterId || !scope.chapterId) return false;
	return (
		image.chapterId === scope.chapterId &&
		normalizeVersionId(image.versionId) === normalizeVersionId(scope.versionId)
	);
}

export function filterBroadcastIllustrationsForItem(
	images: readonly BroadcastIllustration[],
	scope: BroadcastIllustrationItemScope
): BroadcastIllustration[] {
	return images.filter((image) => isBroadcastIllustrationForItem(image, scope));
}

export function isBroadcastIllustrationForCurrentItem(
	image: BroadcastIllustration,
	context: Pick<
		BroadcastIllustrationTimingContext,
		'currentItemId' | 'currentChapterId' | 'currentVersionId'
	>
): boolean {
	return isBroadcastIllustrationForItem(image, {
		itemId: context.currentItemId,
		chapterId: context.currentChapterId,
		versionId: context.currentVersionId
	});
}

/** Local audio time available to the item this image belongs to at the current playback point. */
export function resolveBroadcastIllustrationLocalTime(
	image: BroadcastIllustration,
	context: BroadcastIllustrationTimingContext
): number | null {
	if (image.isCover) return Number.POSITIVE_INFINITY;
	if (context.kind === 'published' && context.replayTimeline) {
		let targetItemId = image.itemId;
		if (targetItemId && !context.replayTimeline.items.some((item) => item.id === targetItemId)) {
			targetItemId = null;
		}
		if (!targetItemId && image.chapterId) {
			const version = normalizeVersionId(image.versionId);
			const match = context.replayTimeline.items.find(
				(item) =>
					item.chapterId === image.chapterId && normalizeVersionId(item.versionId) === version
			);
			targetItemId = match?.id || null;
		}
		return resolveBroadcastItemLocalTimeAtProgram(
			context.replayTimeline,
			targetItemId,
			context.programTimeSeconds
		);
	}
	if (image.itemId) {
		if (context.currentItemId && image.itemId === context.currentItemId) {
			return finiteNonNegative(context.localTimeSeconds);
		}
		const items = context.items ?? [];
		const imageIndex = items.findIndex((item) => item.id === image.itemId);
		const currentIndex = context.currentItemId
			? items.findIndex((item) => item.id === context.currentItemId)
			: -1;
		if (imageIndex >= 0 && currentIndex >= 0) {
			return imageIndex < currentIndex ? Number.POSITIVE_INFINITY : null;
		}
		return null;
	}
	// Legacy image without itemId: fallback to chapter + version of the current item.
	if (
		image.chapterId &&
		image.chapterId === context.currentChapterId &&
		normalizeVersionId(image.versionId) === normalizeVersionId(context.currentVersionId)
	) {
		return finiteNonNegative(context.localTimeSeconds);
	}
	return null;
}

/** Compares local item offset with local item time (never with program time). */
export function isBroadcastIllustrationRevealed(
	image: BroadcastIllustration,
	context: BroadcastIllustrationTimingContext
): boolean {
	if (image.isCover) return true;
	if (!image.itemId && !image.chapterId) return true;
	const localTime = resolveBroadcastIllustrationLocalTime(image, context);
	if (localTime === null) return false;
	if (!Number.isFinite(localTime)) return localTime > 0;
	return localTime + 0.001 >= finiteNonNegative(image.showAtSeconds);
}
