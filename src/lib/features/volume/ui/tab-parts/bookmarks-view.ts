import type { BookmarkEditorTarget } from '$lib/features/bookmarks/ui/BookmarkEditorModal.svelte';
import type { BookmarkClipTarget, SharedClipRef } from '$lib/features/services';
import type { OfflineBookmark, OfflineChapter } from '$lib/features/offline-db';
import { strings } from '$lib/shared/constants';

export type BookmarkSort = 'new' | 'old' | 'chapter';

export interface BookmarkChapterAudioVersion {
	chapterId: string;
	versionId: string;
	title: string;
	audioUrl: string;
	durationSeconds: number;
}

export interface BookmarkClipState {
	shared: SharedClipRef | null;
	copied: boolean;
	sharing: boolean;
}

export interface BookmarkPlaybackTarget {
	chapterId: string;
	versionId: string;
	position: number;
	clipStart: number | null;
	clipEnd: number | null;
	chapter: OfflineChapter;
	version: BookmarkChapterAudioVersion | null;
}

export function bookmarkVersionId(bookmark: Pick<OfflineBookmark, 'versionId'>): string {
	return bookmark.versionId ?? 'default';
}

export function bookmarkChapter(
	bookmark: Pick<OfflineBookmark, 'chapterId'>,
	chapters: readonly OfflineChapter[]
): OfflineChapter | undefined {
	return chapters.find((chapter) => chapter.id === bookmark.chapterId);
}

export function bookmarkAudioVersion(
	bookmark: Pick<OfflineBookmark, 'chapterId' | 'versionId'>,
	chapterVersions: readonly BookmarkChapterAudioVersion[]
): BookmarkChapterAudioVersion | undefined {
	const versionId = bookmarkVersionId(bookmark);
	if (versionId === 'default') return undefined;
	return chapterVersions.find(
		(version) => version.chapterId === bookmark.chapterId && version.versionId === versionId
	);
}

export function bookmarkClipTarget(
	bookmark: OfflineBookmark,
	chapter: OfflineChapter | undefined,
	version: BookmarkChapterAudioVersion | undefined
): BookmarkClipTarget | null {
	if (!chapter) return null;
	return {
		bookmarkId: bookmark.id,
		chapterId: chapter.id,
		versionId: bookmarkVersionId(bookmark),
		timestampSeconds: bookmark.timestampSeconds,
		endTimestampSeconds: bookmark.endTimestampSeconds ?? null,
		durationSeconds: version?.durationSeconds ?? chapter.durationSeconds ?? null,
		note: bookmark.note ?? null
	};
}

export function bookmarkHasClip(
	bookmark: Pick<OfflineBookmark, 'timestampSeconds' | 'endTimestampSeconds'>
): boolean {
	return (
		bookmark.endTimestampSeconds != null && bookmark.endTimestampSeconds > bookmark.timestampSeconds
	);
}

export function bookmarkEditTarget(
	bookmark: OfflineBookmark,
	chapters: readonly OfflineChapter[],
	chapterVersions: readonly BookmarkChapterAudioVersion[],
	volumeTitle: string | null | undefined
): BookmarkEditorTarget {
	const chapter = bookmarkChapter(bookmark, chapters);
	const version = bookmarkAudioVersion(bookmark, chapterVersions);
	return {
		title: version?.title || chapter?.title || strings.bookmarks.chapterFallbackTitle,
		subtitle: volumeTitle ?? null,
		audioUrl: version?.audioUrl || chapter?.audioUrl || null,
		durationSeconds: version?.durationSeconds || chapter?.durationSeconds || 300,
		initialStart: bookmark.timestampSeconds,
		initialEnd: bookmark.endTimestampSeconds ?? null,
		initialNote: bookmark.note ?? ''
	};
}

export function bookmarkPlaybackTarget(
	bookmark: OfflineBookmark,
	chapters: readonly OfflineChapter[],
	chapterVersions: readonly BookmarkChapterAudioVersion[]
): BookmarkPlaybackTarget | null {
	const chapter = bookmarkChapter(bookmark, chapters);
	if (!chapter) return null;
	const hasClip = bookmarkHasClip(bookmark);
	return {
		chapterId: bookmark.chapterId,
		versionId: bookmarkVersionId(bookmark),
		position: bookmark.timestampSeconds,
		clipStart: hasClip ? bookmark.timestampSeconds : null,
		clipEnd: hasClip ? (bookmark.endTimestampSeconds ?? null) : null,
		chapter,
		version: bookmarkAudioVersion(bookmark, chapterVersions) ?? null
	};
}

export function filterBookmarks(
	bookmarks: readonly OfflineBookmark[],
	chapterById: ReadonlyMap<string, OfflineChapter>,
	query: string
): OfflineBookmark[] {
	const needle = query.trim().toLowerCase();
	if (!needle) return [...bookmarks];
	return bookmarks.filter((bookmark) => {
		const chapter = chapterById.get(bookmark.chapterId);
		return [bookmark.note, chapter?.title]
			.filter(Boolean)
			.some((value) => String(value).toLowerCase().includes(needle));
	});
}

export function sortBookmarks(
	bookmarks: readonly OfflineBookmark[],
	chapterById: ReadonlyMap<string, OfflineChapter>,
	sortBy: BookmarkSort
): OfflineBookmark[] {
	return [...bookmarks].sort((a, b) => {
		if (sortBy === 'old') return (a.createdAt || 0) - (b.createdAt || 0);
		if (sortBy === 'chapter') {
			const chA = chapterById.get(a.chapterId)?.chapterNumber ?? 0;
			const chB = chapterById.get(b.chapterId)?.chapterNumber ?? 0;
			if (chA !== chB) return chA - chB;
			return a.timestampSeconds - b.timestampSeconds;
		}
		return (b.createdAt || 0) - (a.createdAt || 0);
	});
}

export function hasNonDefaultVersion(
	chapterVersions: readonly BookmarkChapterAudioVersion[]
): boolean {
	return chapterVersions.some((version) => version.versionId !== 'default');
}

export function bookmarkShareTitle(copied: boolean, shared: SharedClipRef | null): string {
	if (copied) return strings.bookmarks.linkCopiedTitle;
	if (shared?.isPublic) return strings.bookmarks.copyLinkTitle;
	if (shared) return strings.bookmarks.activateAndCopyTitle;
	return strings.bookmarks.shareBookmarkTitle;
}
