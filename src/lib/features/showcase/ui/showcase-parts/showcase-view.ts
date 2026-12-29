import type { ShowcaseBook } from '$lib/shared/types';

/** How long a programmatic scroll suppresses visibility-driven index updates. */
export const SHOWCASE_SCROLL_SETTLE_MS = 800;

export type ShowcaseBookRef = Pick<ShowcaseBook, 'id'>;

/** Index of the book referenced by the `?book=` search param, or -1 when absent/unknown. */
export function showcaseIndexForBook(
	books: readonly ShowcaseBookRef[],
	bookId: string | null | undefined
): number {
	if (!bookId) return -1;
	return books.findIndex((book) => book.id === bookId);
}

/** Path + query of the current URL with `?book=` pointing at the given showcase slide. */
export function showcaseBookHref(href: string, bookId: string): string {
	const url = new URL(href);
	url.searchParams.set('book', bookId);
	return url.pathname + url.search;
}

/**
 * The next current index when a slide becomes visible through manual scrolling.
 * Programmatic scrolls and repeated reports for the same slide are ignored.
 */
export function showcaseVisibleIndex(
	visibleIndex: number,
	currentIndex: number,
	programmatic: boolean
): number | null {
	if (programmatic || visibleIndex === currentIndex) return null;
	return visibleIndex;
}

/** Index to scroll to for a step from the current slide, clamped to the slides range. */
export function adjacentShowcaseIndex(currentIndex: number, step: number, count: number): number {
	if (count <= 0) return 0;
	return Math.min(count - 1, Math.max(0, currentIndex + step));
}
