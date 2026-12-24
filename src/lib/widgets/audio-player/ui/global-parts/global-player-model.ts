import {
	bookmarkMatchesBroadcastItem,
	broadcastProgramBarTime,
	readBroadcastReplayTrackMeta,
	type BroadcastProgramMoment,
	type BroadcastProgramBar
} from '$lib/entities/broadcast';
import { normalizeVersionId, type Track } from '$lib/entities/audio';
import { isMomentSpoilerLocked } from '$lib/entities/moment';
import { formatDuration } from '$lib/shared/lib/utils';

export type GlobalPlayerPlaybackSource = 'live' | 'replay' | 'regular';

/** Chapter moment projected for the global player panel and seek markers. */
export interface GlobalPlayerMoment {
	id: string;
	key?: string;
	chapterId: string;
	versionId: string;
	title: string;
	timestampSeconds: number;
	programTimeSeconds?: number;
	itemId?: string;
	itemTitle?: string;
	volumeTitle?: string;
	bookTitle?: string;
	illustrationId?: string | null;
	imageUrl?: string | null;
	caption?: string | null;
}

export interface GlobalPlayerSeekMarker {
	id: string;
	percent: number;
	endPercent?: number;
	note?: string;
	kind?: 'bookmark' | 'illustration' | 'moment';
}

export interface GlobalPlayerBookmark {
	id?: string;
	chapterId?: string | null;
	versionId?: string | null;
	broadcastItemId?: string | null;
	timestampSeconds: number;
	endTimestampSeconds?: number | null;
	note?: string | null;
}

export interface GlobalPlayerScheduledArtwork {
	id?: string;
	imageUrl: string;
	showAtSeconds: number;
}

export interface GlobalPlayerReplayGap {
	broadcastId: string;
	programEndSeconds: number;
	remainingSeconds: number;
}

export interface GlobalPlayerMomentLockContext {
	isBroadcast: boolean;
	reachedSeconds: number;
	showAllSpoilers: boolean;
	isChapterCompleted: boolean;
}

export function playbackSourceOf(
	isLiveBroadcast: boolean,
	isBroadcast: boolean
): GlobalPlayerPlaybackSource {
	return isLiveBroadcast ? 'live' : isBroadcast ? 'replay' : 'regular';
}

/** `/api/chapters/:id/most-replayed` payload: exactly 100 finite buckets or nothing. */
export function parseMostReplayedBuckets(payload: unknown): number[] | null {
	const buckets = (payload as { buckets?: unknown } | null | undefined)?.buckets;
	if (
		Array.isArray(buckets) &&
		buckets.length === 100 &&
		buckets.every((value) => typeof value === 'number' && Number.isFinite(value))
	) {
		return buckets as number[];
	}
	return null;
}

/** Identity of the most-replayed request: regular chapters only, never live or replay. */
export function mostReplayedChapterKey(
	track: {
		id?: unknown;
		versionId?: unknown;
		broadcastId?: unknown;
		broadcastLive?: unknown;
	} | null
): string | null {
	if (!track || track.broadcastId || track.broadcastLive) return null;
	if (typeof track.id !== 'string' || !track.id) return null;
	return track.id + '::' + normalizeVersionId(track.versionId);
}

export function buildScheduledArtworks(raw: unknown): GlobalPlayerScheduledArtwork[] {
	if (!Array.isArray(raw)) return [];
	return (raw as unknown[])
		.filter(
			(item): item is GlobalPlayerScheduledArtwork =>
				Boolean(item) &&
				typeof item === 'object' &&
				typeof (item as GlobalPlayerScheduledArtwork).imageUrl === 'string' &&
				Number.isFinite((item as GlobalPlayerScheduledArtwork).showAtSeconds)
		)
		.sort((a, b) => a.showAtSeconds - b.showAtSeconds);
}

export function pickActiveArtwork(
	scheduled: readonly GlobalPlayerScheduledArtwork[],
	currentTime: number,
	fallback: string | undefined
): string | undefined {
	if (!scheduled.length) return fallback;
	return (
		[...scheduled].reverse().find((image) => image.showAtSeconds <= currentTime)?.imageUrl ??
		fallback
	);
}

/** Broadcast program moments → the shared chapter-moment shape, ordered by program time. */
export function toBroadcastMoments(
	programMoments: readonly BroadcastProgramMoment[]
): GlobalPlayerMoment[] {
	return programMoments
		.map((moment) => ({
			id: moment.id,
			key: moment.key,
			chapterId: moment.chapterId,
			versionId: moment.versionId,
			title: moment.title,
			timestampSeconds: moment.showAtSeconds,
			programTimeSeconds: moment.programTimeSeconds,
			itemId: moment.itemId,
			itemTitle: moment.itemTitle,
			volumeTitle: moment.volumeTitle,
			bookTitle: moment.bookTitle,
			illustrationId: moment.illustrationId,
			imageUrl: moment.imageUrl,
			caption: moment.caption
		}))
		.sort(
			(a, b) =>
				(a.programTimeSeconds ?? 0) - (b.programTimeSeconds ?? 0) || a.id.localeCompare(b.id)
		);
}

export interface ActiveChapterMomentsInput {
	isBroadcast: boolean;
	broadcastMoments: readonly GlobalPlayerMoment[];
	chapterId: string;
	versionId: string;
	currentMomentsKey: string;
	fetchedMoments: readonly GlobalPlayerMoment[];
	fetchedMomentsKey: string;
	localMoments: readonly GlobalPlayerMoment[];
}

/**
 * Moments shown by the player: broadcast program moments, fresh server moments while the
 * fetch still matches the current chapter/version, then the Dexie fallback with the
 * default-version fallback for named voice versions.
 */
export function pickActiveChapterMoments(input: ActiveChapterMomentsInput): GlobalPlayerMoment[] {
	if (input.isBroadcast) return input.broadcastMoments as GlobalPlayerMoment[];
	const { chapterId, versionId } = input;
	if (!chapterId) return [];
	if (input.fetchedMomentsKey === input.currentMomentsKey && input.fetchedMoments.length > 0) {
		return input.fetchedMoments.filter((moment) => moment.chapterId === chapterId);
	}
	const rows = input.localMoments.filter((moment) => moment.chapterId === chapterId);
	if (!rows.length) return [];
	const versionRows = rows.filter((moment) => (moment.versionId ?? 'default') === versionId);
	const picked =
		versionRows.length > 0 || versionId === 'default'
			? versionRows
			: rows.filter((moment) => (moment.versionId ?? 'default') === 'default');
	return [...picked].sort((a, b) => a.timestampSeconds - b.timestampSeconds);
}

/** Last moment at or before the supplied playback time; returns null before the first one. */
export function findCurrentChapterMoment(
	moments: readonly GlobalPlayerMoment[],
	timeSeconds: number,
	isBroadcast: boolean
): GlobalPlayerMoment | null {
	let current: GlobalPlayerMoment | null = null;
	for (const moment of moments) {
		const momentTime =
			isBroadcast && moment.programTimeSeconds !== undefined
				? moment.programTimeSeconds
				: moment.timestampSeconds;
		if (momentTime <= timeSeconds) {
			current = moment;
		} else {
			break;
		}
	}
	return current;
}

export function momentDisplaySeconds(moment: GlobalPlayerMoment, isBroadcast: boolean): number {
	return isBroadcast && moment.programTimeSeconds !== undefined
		? moment.programTimeSeconds
		: moment.timestampSeconds;
}

export function isGlobalPlayerMomentLocked(
	moment: GlobalPlayerMoment,
	context: GlobalPlayerMomentLockContext
): boolean {
	return isMomentSpoilerLocked({
		timestampSeconds: momentDisplaySeconds(moment, context.isBroadcast),
		reachedSeconds: context.reachedSeconds,
		showAllSpoilers: context.showAllSpoilers,
		isChapterCompleted: context.isChapterCompleted
	});
}

/**
 * Furthest playback point the spoiler gate trusts: broadcast program time, the replay's
 * local time (never completed-progress), or max(currentTime, stored chapter progress).
 */
export function resolveReachedMomentSeconds(input: {
	isBroadcast: boolean;
	programTime: number;
	hasReplayMeta: boolean;
	currentTime: number;
	progressSeconds?: number | null;
}): number {
	if (input.isBroadcast) return input.programTime;
	if (input.hasReplayMeta) return input.currentTime;
	return Math.max(input.currentTime, input.progressSeconds ?? 0);
}

export function resolveProgramTime(input: {
	bar: BroadcastProgramBar | null;
	track: Track | null;
	currentTime: number;
	replayGap: GlobalPlayerReplayGap | null;
}): number {
	const { bar, track, currentTime, replayGap } = input;
	if (!bar || !track) return 0;
	if (bar.mode === 'replay') {
		if (replayGap && replayGap.broadcastId === bar.broadcastId) {
			return Math.max(
				0,
				Math.min(
					bar.programDurationSeconds,
					replayGap.programEndSeconds - replayGap.remainingSeconds
				)
			);
		}
		const meta = readBroadcastReplayTrackMeta(track);
		return broadcastProgramBarTime(bar, currentTime, { replayMeta: meta });
	}
	return broadcastProgramBarTime(bar, currentTime, {
		itemId: typeof track.broadcastItemId === 'string' ? track.broadcastItemId : null
	});
}

/**
 * Local seek target for a program-scale seek. `null` means the replay segment is not
 * present in this bar and the local seek must be skipped; a number (including the raw
 * program second when there is no replay meta) is the chapter-audio position to seek to.
 */
export function resolveReplaySeekPosition(
	bar: BroadcastProgramBar,
	track: Track | null,
	programSeconds: number
): number | null {
	const meta = readBroadcastReplayTrackMeta(track);
	if (!meta) return programSeconds;
	const segment = (bar.segments ?? []).find((candidate) => candidate.id === meta.segmentId);
	if (!segment) return null;
	return Math.max(
		segment.audioStartSeconds,
		Math.min(
			segment.audioEndSeconds,
			segment.audioStartSeconds +
				(programSeconds - segment.programStartSeconds) * segment.playbackRate
		)
	);
}

function bookmarkToMarker(
	bookmark: GlobalPlayerBookmark,
	duration: number
): GlobalPlayerSeekMarker {
	return {
		id: bookmark.id ?? String(bookmark.timestampSeconds),
		percent: Math.max(0, Math.min(100, (bookmark.timestampSeconds / duration) * 100)),
		endPercent: bookmark.endTimestampSeconds
			? Math.max(0, Math.min(100, (bookmark.endTimestampSeconds / duration) * 100))
			: undefined,
		note: bookmark.note || formatDuration(bookmark.timestampSeconds)
	};
}

export interface BookmarkMarkersInput {
	duration: number;
	track: Track | null;
	isBroadcast: boolean;
	isBroadcastHost: boolean;
	localBookmarks: readonly GlobalPlayerBookmark[];
}

/**
 * Marker set for the seek bar: host bookmarks for hosts, listener-visible broadcast
 * bookmarks for listeners of a broadcast, and local Dexie bookmarks otherwise.
 */
export function buildBookmarkMarkers(input: BookmarkMarkersInput): GlobalPlayerSeekMarker[] {
	const { duration, track, isBroadcast, isBroadcastHost, localBookmarks } = input;
	if (track?.broadcastBookmarksVisible === false) return [];
	if (!duration) return [];
	const versionId = track?.versionId ?? 'default';
	const trackChapterId = String(track?.id ?? '');
	const trackItemId =
		typeof track?.broadcastItemId === 'string' && track.broadcastItemId
			? track.broadcastItemId
			: null;
	const broadcastScope = { itemId: trackItemId, chapterId: trackChapterId, versionId };
	const localMarkers = localBookmarks
		.filter((bookmark) => (bookmark.versionId ?? 'default') === versionId)
		.filter((bookmark) => !isBroadcast || bookmarkMatchesBroadcastItem(bookmark, broadcastScope))
		.map((bookmark) => bookmarkToMarker(bookmark, duration));
	if (isBroadcastHost) return localMarkers;
	const broadcastRaw = track?.broadcastBookmarks;
	if (isBroadcast && Array.isArray(broadcastRaw)) {
		const rawMarkers = (broadcastRaw as unknown[])
			.filter(
				(item): item is GlobalPlayerBookmark =>
					Boolean(item) &&
					typeof item === 'object' &&
					Number.isFinite((item as { timestampSeconds?: number }).timestampSeconds)
			)
			.filter((item) =>
				item.broadcastItemId || item.chapterId
					? bookmarkMatchesBroadcastItem(item, broadcastScope)
					: (item.versionId ?? 'default') === versionId
			)
			.map((bookmark) => bookmarkToMarker(bookmark, duration));
		return rawMarkers;
	}
	return localMarkers;
}

export function buildCombinedSeekMarkers(input: {
	duration: number;
	bookmarkMarkers: readonly GlobalPlayerSeekMarker[];
	moments: readonly GlobalPlayerMoment[];
	isMomentLocked: (moment: GlobalPlayerMoment) => boolean;
}): GlobalPlayerSeekMarker[] {
	const { duration, bookmarkMarkers, moments, isMomentLocked } = input;
	const bookmarks = bookmarkMarkers.map((marker) => ({ ...marker, kind: 'bookmark' as const }));
	if (!duration || !moments.length) return bookmarks;
	const momentMarkers = moments
		.filter((moment) => moment.timestampSeconds >= 0 && moment.timestampSeconds <= duration)
		.map((moment) => {
			const locked = isMomentLocked(moment);
			return {
				id: 'moment-' + moment.id,
				percent: Math.max(0, Math.min(100, (moment.timestampSeconds / duration) * 100)),
				kind: (moment.illustrationId ? 'illustration' : 'moment') as 'illustration' | 'moment',
				note: locked
					? `Спойлер · ${formatDuration(moment.timestampSeconds)}`
					: `${moment.title} (${formatDuration(moment.timestampSeconds)})`
			};
		});
	return [...bookmarks, ...momentMarkers];
}

export function isBroadcastPath(pathname: string): boolean {
	return pathname === '/broadcasts' || pathname.startsWith('/broadcasts/');
}

export function isClipPreviewHidden(clipPreview: unknown, pathname: string): boolean {
	return clipPreview === true && /^\/bookmarks\/[^/]+\/?$/.test(pathname);
}
