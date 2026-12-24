import type { EnrichedBookmark } from '$lib/features/client';

export type BookmarkKindFilter = 'all' | 'chapters' | 'broadcasts' | 'clips' | 'notes';
export type BookmarkSort = 'new' | 'old' | 'chapter';

export interface BookmarkFilters {
	query: string;
	bookId: string;
	kind: BookmarkKindFilter;
	sort: BookmarkSort;
}

export const DEFAULT_BOOKMARK_FILTERS: BookmarkFilters = {
	query: '',
	bookId: 'all',
	kind: 'all',
	sort: 'new'
};

export interface BookmarkBookOption {
	id: string;
	title: string;
}

/** A bookmark is a clip when it has a non-empty interval beyond its start point. */
export function bookmarkHasClip(
	item: Pick<EnrichedBookmark, 'timestampSeconds' | 'endTimestampSeconds'>
): boolean {
	return item.endTimestampSeconds != null && item.endTimestampSeconds > item.timestampSeconds;
}

/** Distinct books of the loaded bookmarks, sorted by title for the filter select. */
export function bookmarkBookOptions(items: readonly EnrichedBookmark[]): BookmarkBookOption[] {
	const map = new Map<string, string>();
	for (const item of items) {
		if (item.book?.id && item.book.title) map.set(item.book.id, item.book.title);
	}
	return [...map.entries()]
		.map(([id, title]) => ({ id, title }))
		.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
}

export function hasActiveBookmarkFilters(filters: BookmarkFilters): boolean {
	return (
		filters.query.trim() !== '' ||
		filters.bookId !== 'all' ||
		filters.kind !== 'all' ||
		filters.sort !== 'new'
	);
}

const SEARCH_FIELDS = (item: EnrichedBookmark): Array<string | undefined | null> => [
	item.note,
	item.chapter?.title,
	item.volume?.title,
	item.book?.title,
	item.broadcastTitle,
	item.broadcastBookTitle,
	item.broadcastVolumeTitle
];

/** Applies the bookmark search, book, kind and sort controls to a loaded list. */
export function filterBookmarks(
	items: readonly EnrichedBookmark[],
	filters: BookmarkFilters
): EnrichedBookmark[] {
	const query = filters.query.trim().toLowerCase();
	const list = items.filter((item) => {
		if (filters.bookId !== 'all' && item.book?.id !== filters.bookId) return false;
		if (filters.kind === 'chapters' && item.broadcastId) return false;
		if (filters.kind === 'broadcasts' && !item.broadcastId) return false;
		if (filters.kind === 'clips' && !bookmarkHasClip(item)) return false;
		if (filters.kind === 'notes' && !item.note?.trim()) return false;
		if (!query) return true;
		return SEARCH_FIELDS(item)
			.filter(Boolean)
			.some((value) => String(value).toLowerCase().includes(query));
	});

	return [...list].sort((a, b) => {
		if (filters.sort === 'old') return (a.createdAt || 0) - (b.createdAt || 0);
		if (filters.sort === 'chapter') {
			const bookCmp = (a.book?.title ?? '').localeCompare(b.book?.title ?? '', 'ru');
			if (bookCmp !== 0) return bookCmp;
			const volCmp = (a.volume?.sortOrder ?? 0) - (b.volume?.sortOrder ?? 0);
			if (volCmp !== 0) return volCmp;
			const chCmp = (a.chapter?.chapterNumber ?? 0) - (b.chapter?.chapterNumber ?? 0);
			if (chCmp !== 0) return chCmp;
			return a.timestampSeconds - b.timestampSeconds;
		}
		return (b.createdAt || 0) - (a.createdAt || 0);
	});
}

export function totalPagesFor(itemCount: number, pageSize: number): number {
	return Math.max(1, Math.ceil(itemCount / Math.max(1, pageSize)));
}

export function paginateItems<T>(items: readonly T[], page: number, pageSize: number): T[] {
	const safePage = Math.max(1, Math.floor(page));
	const safeSize = Math.max(1, Math.floor(pageSize));
	return items.slice((safePage - 1) * safeSize, safePage * safeSize);
}
