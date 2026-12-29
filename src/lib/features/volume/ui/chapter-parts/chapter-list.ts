import { audioVersionKey, isBroadcastProgressKey, type Track } from '$lib/entities/audio';
import type {
	OfflineChapter,
	OfflineChapterLike,
	OfflineProgress,
	OfflineVolume
} from '$lib/features/offline-db';

/** Chapter audio version row, as delivered to the volume page. */
export interface ChapterAudioVersion {
	id: string;
	chapterId: string;
	versionId: string;
	title: string;
	audioUrl: string;
	durationSeconds: number;
	audioSizeBytes?: number | null;
	telegramPostUrl?: string | null;
	chapterStart: number;
	chapterEnd: number;
}

export interface ChapterVersionLike {
	chapterId: string;
	versionId: string;
	count: number;
}

export interface ServerChapterProgress {
	chapterId: string;
	versionId: string;
	progressSeconds: number;
	isCompleted: boolean | null;
	updatedAt: Date | string | null;
}

export interface ChapterDisplayOrder {
	childrenByParent: Map<string, OfflineChapter[]>;
	displayChapters: OfflineChapter[];
}

/**
 * Builds the flat chapter order: parent rows followed by their children, while
 * orphaning children (parent is not in the list) become roots.
 */
export function buildChapterDisplayOrder(chapters: readonly OfflineChapter[]): ChapterDisplayOrder {
	const childrenByParent = new Map<string, OfflineChapter[]>();
	for (const chapter of chapters) {
		const parentId = chapter.parentChapterId;
		if (!parentId) continue;
		const list = childrenByParent.get(parentId);
		if (list) list.push(chapter);
		else childrenByParent.set(parentId, [chapter]);
	}
	for (const list of childrenByParent.values())
		list.sort((a, b) => (a.partOrder ?? a.chapterNumber) - (b.partOrder ?? b.chapterNumber));

	const ids = new Set(chapters.map((chapter) => chapter.id));
	const roots = chapters.filter(
		(chapter) => !chapter.parentChapterId || !ids.has(chapter.parentChapterId)
	);
	const displayChapters: OfflineChapter[] = [];
	for (const root of roots) {
		displayChapters.push(root, ...(childrenByParent.get(root.id) ?? []));
	}
	return { childrenByParent, displayChapters };
}

/** Part badge number: children default to 2, parents with children default to 1. */
export function chapterPartIndex(
	chapter: OfflineChapter,
	childrenByParent: ReadonlyMap<string, OfflineChapter[]>
): number {
	if (!chapter.parentChapterId) {
		return (childrenByParent.get(chapter.id)?.length ?? 0) > 0 ? (chapter.partOrder ?? 1) : 0;
	}
	return chapter.partOrder ?? 2;
}

/** Map chapterId -> audio version for the currently selected non-default version. */
export function buildVersionTrackMap(
	versions: readonly ChapterAudioVersion[],
	activeVersionId: string
): Map<string, ChapterAudioVersion> {
	const map = new Map<string, ChapterAudioVersion>();
	for (const version of versions) {
		if (version.versionId === activeVersionId) map.set(version.chapterId, version);
	}
	return map;
}

/**
 * Merges server progress (version-qualified keys) with local Dexie progress;
 * newer local rows win, broadcast progress is ignored.
 */
export function buildProgressMap(
	serverProgress: readonly ServerChapterProgress[],
	localProgress: readonly OfflineProgress[]
): Map<string, OfflineProgress> {
	const map = new Map<string, OfflineProgress>();
	for (const p of serverProgress) {
		const key = audioVersionKey(p.chapterId, p.versionId);
		map.set(key, {
			chapterId: key,
			baseChapterId: p.chapterId,
			versionId: p.versionId,
			progressSeconds: p.progressSeconds,
			isCompleted: Boolean(p.isCompleted),
			updatedAt: p.updatedAt ? new Date(p.updatedAt).getTime() : 0
		});
	}
	for (const p of localProgress) {
		if (p.broadcastId || isBroadcastProgressKey(p.chapterId)) continue;
		const current = map.get(p.chapterId);
		if (!current || (p.updatedAt ?? 0) >= (current.updatedAt ?? 0)) map.set(p.chapterId, p);
	}
	return map;
}

/** Chapter ids that have a local like row. */
export function buildLikedChapterIds(likes: readonly OfflineChapterLike[]): Set<string> {
	const set = new Set<string>();
	for (const like of likes) set.add(like.chapterId);
	return set;
}

/** Server like counts for named audio versions, keyed by version-qualified id. */
export function buildVersionLikeCountMap(
	likes: readonly ChapterVersionLike[]
): Map<string, number> {
	return new Map(
		likes.map((item) => [audioVersionKey(item.chapterId, item.versionId), item.count])
	);
}

/**
 * Like count precedence: local optimistic override -> remote volume stats ->
 * version likes -> default-version chapter count.
 */
export function resolveChapterLikeCount(
	chapter: Pick<OfflineChapter, 'id' | 'likesCount'>,
	activeVersionId: string,
	likeCountOverrides: Readonly<Record<string, number>>,
	remoteLikeCounts: Readonly<Record<string, number>>,
	versionLikesMap: ReadonlyMap<string, number>
): number {
	const key = audioVersionKey(chapter.id, activeVersionId);
	return (
		likeCountOverrides[key] ??
		remoteLikeCounts[key] ??
		versionLikesMap.get(key) ??
		(activeVersionId === 'default' ? chapter.likesCount : 0)
	);
}

export interface SelectedVersionTracksInput {
	displayChapters: readonly OfflineChapter[];
	activeVersionId: string;
	isDefaultVersion: boolean;
	versionTrackFor: (chapterId: string) => ChapterAudioVersion | undefined;
	volume: OfflineVolume | undefined;
	bookId: string;
}

/**
 * Queue for the selected version: the default version uses chapter audio,
 * named versions skip chapters without a track for that version.
 */
export function buildSelectedVersionTracks({
	displayChapters,
	activeVersionId,
	isDefaultVersion,
	versionTrackFor,
	volume,
	bookId
}: SelectedVersionTracksInput): Track[] {
	if (isDefaultVersion) {
		return displayChapters.map((chapter) => ({
			id: chapter.id,
			url: chapter.audioUrl,
			title: chapter.title,
			duration: chapter.durationSeconds,
			versionId: 'default',
			artwork: volume?.coverUrl,
			blurhash: volume?.blurhash,
			album: volume?.title,
			volumeId: volume?.id,
			bookId
		}));
	}

	return displayChapters.flatMap((chapter) => {
		const version = versionTrackFor(chapter.id);
		if (!version) return [];
		return [
			{
				id: chapter.id,
				url: version.audioUrl,
				title: version.title || chapter.title,
				duration: version.durationSeconds,
				versionId: activeVersionId,
				artwork: volume?.coverUrl,
				blurhash: volume?.blurhash,
				album: volume?.title,
				volumeId: volume?.id,
				bookId
			}
		];
	});
}

/** Current playback duration: player duration wins while the chapter is playing. */
export function resolvePlaybackDuration(
	chapterDurationSeconds: number,
	versionDurationSeconds: number | undefined,
	playerDuration: number
): number {
	return playerDuration || versionDurationSeconds || chapterDurationSeconds || 0;
}

/** Resume position from a saved progress row (completed rows restart at 0). */
export function resolveChapterStartTime(saved: OfflineProgress | undefined): number {
	return saved && !saved.isCompleted && saved.progressSeconds > 0 ? saved.progressSeconds : 0;
}

/** Clamped seek ratio for a pointer x coordinate inside a row. */
export function seekRatio(clientX: number, left: number, width: number): number {
	if (!Number.isFinite(width) || width <= 0) return 0;
	return Math.max(0, Math.min(1, (clientX - left) / width));
}
