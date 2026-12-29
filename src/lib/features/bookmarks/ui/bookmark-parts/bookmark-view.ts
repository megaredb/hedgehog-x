import type { EnrichedBookmark } from '$lib/features/client';
import type { BookmarkClipTarget } from '$lib/features/services';
import { strings } from '$lib/shared/constants';
import type { BookmarkEditorProgramContext, BookmarkEditorTarget } from './bookmark-editor';

/** Shared shape that can build a chapter (or broadcast) link for a bookmark/history rows. */
export interface ChapterLinkSource {
	broadcastHref?: string | null;
	chapter?: { id: string } | null;
	volume?: { id: string } | null;
	book?: { id: string } | null;
	versionId?: string | null;
}

/** Path part of a chapter link; broadcast links are passed through by the page. */
export function chapterLinkPath(item: ChapterLinkSource): `/books/${string}/${string}` | null {
	if (!item.book || !item.volume || !item.chapter) return null;
	return `/books/${item.book.id}/${item.volume.id}`;
}

/** Query part of a chapter link: the chapter and its audio version. */
export function chapterLinkQuery(item: ChapterLinkSource): string {
	if (!item.chapter) return '';
	return `?chapter=${encodeURIComponent(item.chapter.id)}&version=${encodeURIComponent(item.versionId ?? 'default')}`;
}

/** Shared clip target for a bookmark; broadcast bookmarks have no chapter clip. */
export function bookmarkClipTarget(item: EnrichedBookmark): BookmarkClipTarget | null {
	if (item.broadcastId || !item.chapter) return null;
	return {
		bookmarkId: item.id,
		chapterId: item.chapter.id,
		versionId: item.versionId ?? 'default',
		timestampSeconds: item.timestampSeconds,
		endTimestampSeconds: item.endTimestampSeconds ?? null,
		durationSeconds: item.version?.durationSeconds ?? item.chapter.durationSeconds ?? null,
		note: item.note ?? null
	};
}

/** Prefilled editor target for the bookmark edit modal. */
export function bookmarkEditTarget(
	item: EnrichedBookmark,
	programContext: BookmarkEditorProgramContext | null = null
): BookmarkEditorTarget {
	return {
		title:
			item.broadcastTitle ??
			item.version?.title ??
			item.chapter?.title ??
			strings.bookmarks.chapterFallbackTitle,
		subtitle: item.volume?.title ?? item.broadcastVolumeTitle ?? null,
		audioUrl: item.version?.audioUrl || item.chapter?.audioUrl || null,
		durationSeconds: item.version?.durationSeconds || item.chapter?.durationSeconds || 300,
		initialStart: item.timestampSeconds,
		initialEnd: item.endTimestampSeconds ?? null,
		initialNote: item.note ?? '',
		...(programContext ? { programContext } : {})
	};
}

export interface BookmarkRowSource {
	broadcastTitle?: string | null;
	broadcastCoverUrl?: string | null;
	chapter?: { title?: string | null } | null;
	volume?: { coverUrl?: string | null; blurhash?: string | null } | null;
	book?: { coverUrl?: string | null; blurhash?: string | null } | null;
}

export function bookmarkRowTitle(item: BookmarkRowSource): string {
	return item.broadcastTitle ?? item.chapter?.title ?? strings.player.chapterFallback;
}

export function bookmarkRowCoverSrc(item: BookmarkRowSource): string | null | undefined {
	return item.broadcastCoverUrl || item.volume?.coverUrl || item.book?.coverUrl;
}

export function bookmarkRowBlurhash(item: BookmarkRowSource): string | null | undefined {
	return item.volume?.blurhash || item.book?.blurhash;
}
