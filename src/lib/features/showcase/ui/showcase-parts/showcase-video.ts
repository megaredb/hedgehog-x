import type { ShowcaseBook } from '$lib/shared/types';

type ShowcaseImagePlacement = Pick<
	ShowcaseBook,
	'bgImagePortraitX' | 'bgImagePortraitY' | 'bgImageLandscapeX' | 'bgImageLandscapeY'
>;

type ShowcaseVideoPlacement = Pick<
	ShowcaseBook,
	'bgVideoPortraitX' | 'bgVideoPortraitY' | 'bgVideoLandscapeX' | 'bgVideoLandscapeY'
>;

/** CSS custom properties that place the showcase image for portrait/landscape crops. */
export function showcaseImageStyle(book: ShowcaseImagePlacement): string {
	return `--home-image-portrait: ${book.bgImagePortraitX ?? 50}% ${book.bgImagePortraitY ?? 50}%; --home-image-landscape: ${book.bgImageLandscapeX ?? 50}% ${book.bgImageLandscapeY ?? 50}%;`;
}

/** CSS custom properties that place the showcase video for portrait/landscape crops. */
export function showcaseVideoStyle(book: ShowcaseVideoPlacement): string {
	return `--home-video-portrait: ${book.bgVideoPortraitX ?? 50}% ${book.bgVideoPortraitY ?? 50}%; --home-video-landscape: ${book.bgVideoLandscapeX ?? 50}% ${book.bgVideoLandscapeY ?? 50}%;`;
}

/**
 * The next mirror candidate after a playback error, or null when every mirror
 * has already been tried (the caller reports the media as unavailable).
 */
export function nextShowcaseVideoCandidate(
	currentIndex: number | undefined,
	candidateCount: number
): number | null {
	const next = (currentIndex ?? 0) + 1;
	return next < candidateCount ? next : null;
}

/** Picks the video URL for the active mirror; offline prefers a same-origin copy. */
export function showcaseVideoSource(
	candidates: readonly string[],
	candidateIndex: number | undefined,
	online: boolean,
	localCandidate: string | undefined
): string {
	if (!online && localCandidate) return localCandidate;
	return candidates[candidateIndex ?? 0] ?? candidates[0] ?? '';
}

/** First candidate that resolves to the current origin (usable without the network). */
export function sameOriginVideoCandidate(
	candidates: readonly string[],
	origin: string,
	baseHref: string
): string | undefined {
	return candidates.find((candidate) => {
		try {
			return new URL(candidate, baseHref).origin === origin;
		} catch {
			return false;
		}
	});
}
