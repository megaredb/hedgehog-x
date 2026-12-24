import { adminStrings } from '$lib/shared/constants';
import { pluralRu } from '$lib/shared/lib/utils';
import type { AdminArchiveTrack, AdminIllustration, ContentIntent, ContentTab } from '../types';

/** Russian plural picker for the content page count labels. */
export function contentPlural(count: number, forms: readonly [string, string, string]): string {
	return pluralRu(count, forms[0], forms[1], forms[2]);
}

/** Allowed values for the URL-driven chapter/volume sort controls. */
export const VOLUME_SORTS = ['number', 'title', 'updated', 'chapters'] as const;
export type VolumeSort = (typeof VOLUME_SORTS)[number];
export const CHAPTER_SORTS = ['number', 'title', 'duration', 'updated'] as const;
export type ChapterSort = (typeof CHAPTER_SORTS)[number];
export const SORT_DIRECTIONS = ['asc', 'desc'] as const;
export type SortDirection = (typeof SORT_DIRECTIONS)[number];

export interface SortOption<T extends string> {
	value: T;
	label: string;
}

export const VOLUME_SORT_OPTIONS: readonly SortOption<VolumeSort>[] = [
	{ value: 'number', label: adminStrings.contentSortByNumber },
	{ value: 'title', label: adminStrings.contentSortByTitle },
	{ value: 'updated', label: adminStrings.contentSortByUpdated },
	{ value: 'chapters', label: adminStrings.contentSortByChapters }
];

export const CHAPTER_SORT_OPTIONS: readonly SortOption<ChapterSort>[] = [
	{ value: 'number', label: adminStrings.contentSortByNumber },
	{ value: 'title', label: adminStrings.contentSortByTitle },
	{ value: 'duration', label: adminStrings.contentSortByDuration },
	{ value: 'updated', label: adminStrings.contentSortByUpdated }
];

const CONTENT_STATUS_LABELS: Record<string, string> = {
	ongoing: adminStrings.contentStatusOngoing,
	completed: adminStrings.contentStatusCompleted,
	hiatus: adminStrings.contentStatusHiatus,
	dropped: adminStrings.contentStatusDropped
};

export function contentStatusLabel(status: string | null): string {
	return CONTENT_STATUS_LABELS[status ?? ''] ?? status ?? '—';
}

export function contentStatusVariant(status: string | null): 'secondary' | 'outline' {
	return status === 'completed' ? 'secondary' : 'outline';
}

/** Volume number label shared by the search result rows and the volume cards. */
export function contentVolumeNumberLabel(volumeNumber: number | null): string {
	return volumeNumber
		? `${adminStrings.contentVolumePrefix}${volumeNumber}`
		: adminStrings.volumeNumberPlaceholder;
}

/** Read one URL query value, accepting only the known sort/direction literals. */
export function queryChoice<T extends string>(
	searchParams: URLSearchParams,
	key: string,
	allowed: readonly T[],
	fallback: T
): T {
	const value = searchParams.get(key);
	return allowed.includes(value as T) ? (value as T) : fallback;
}

export function nextSortDirection(direction: SortDirection): SortDirection {
	return direction === 'asc' ? 'desc' : 'asc';
}

/** Patch the current URL query with the sort values, keeping the hash and everything else. */
export function buildSortSearch(url: URL, values: Record<string, string | null>): string {
	const next = new URL(url);
	for (const [key, value] of Object.entries(values)) {
		if (value === null || value === '') next.searchParams.delete(key);
		else next.searchParams.set(key, value);
	}
	return next.search + next.hash;
}

export interface ContentNavigationParams {
	book?: string | null;
	volume?: string | null;
	tab?: ContentTab | null;
	edit?: string | null;
	chapter?: string | null;
	new?: ContentIntent | null;
	q?: string | null;
}

/**
 * Query for the admin content page: like the page's previous `navigate`, resets the
 * dialog/query keys, drops cpage/ipage when the selected volume changes.
 */
export function buildContentNavigationSearch(
	currentUrl: URL,
	params: ContentNavigationParams,
	current: { bookId: string | null; volumeId: string | null }
): string {
	const url = new URL(currentUrl);
	const sameVolume =
		(params.book ?? null) === current.bookId && (params.volume ?? null) === current.volumeId;
	for (const key of ['book', 'volume', 'tab', 'edit', 'chapter', 'new', 'q']) {
		url.searchParams.delete(key);
	}
	if (!sameVolume) {
		url.searchParams.delete('cpage');
		url.searchParams.delete('ipage');
	}
	if (params.book) url.searchParams.set('book', params.book);
	if (params.volume) url.searchParams.set('volume', params.volume);
	if (params.tab) url.searchParams.set('tab', params.tab);
	if (params.edit) url.searchParams.set('edit', params.edit);
	if (params.chapter) url.searchParams.set('chapter', params.chapter);
	if (params.new) url.searchParams.set('new', params.new);
	if (params.q) url.searchParams.set('q', params.q);
	return url.search + url.hash;
}

export type IllustrationSubTab = 'gallery' | 'timeline';

export interface IllustrationTimingInfo {
	chapterNumber: number;
	chapterTitle: string;
	showAtSeconds: number;
}

export interface ChapterTimingSource {
	chapterId: string;
	illustrationId: string;
	showAtSeconds: number;
}

/**
 * Earliest timing (chapter number, then timecode) per illustration. An illustration
 * with a timing is placed by the timeline and is not manually reorderable.
 */
export function buildIllustrationTimings(
	chapterOptions: readonly { id: string; chapterNumber: number; title: string }[],
	timings: readonly ChapterTimingSource[]
): Map<string, IllustrationTimingInfo> {
	const chaptersById = new Map(chapterOptions.map((chapter) => [chapter.id, chapter] as const));
	const map = new Map<string, IllustrationTimingInfo>();
	for (const timing of timings) {
		const chapter = chaptersById.get(timing.chapterId);
		if (!chapter) continue;
		const current = map.get(timing.illustrationId);
		const next = {
			chapterNumber: chapter.chapterNumber,
			chapterTitle: chapter.title,
			showAtSeconds: timing.showAtSeconds
		};
		if (
			!current ||
			next.chapterNumber < current.chapterNumber ||
			(next.chapterNumber === current.chapterNumber && next.showAtSeconds < current.showAtSeconds)
		) {
			map.set(timing.illustrationId, next);
		}
	}
	return map;
}

/** Timed illustrations first (by chapter/time), then manual ones by sortOrder. */
export function orderIllustrations(
	illustrations: readonly AdminIllustration[],
	timingsById: ReadonlyMap<string, IllustrationTimingInfo>
): AdminIllustration[] {
	const timed: AdminIllustration[] = [];
	const manual: AdminIllustration[] = [];
	for (const illustration of illustrations) {
		(timingsById.has(illustration.id) ? timed : manual).push(illustration);
	}
	timed.sort((a, b) => {
		const left = timingsById.get(a.id);
		const right = timingsById.get(b.id);
		if (!left || !right) return 0;
		return (
			left.chapterNumber - right.chapterNumber ||
			left.showAtSeconds - right.showAtSeconds ||
			a.sortOrder - b.sortOrder
		);
	});
	manual.sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
	return [...timed, ...manual];
}

export function draggableIllustrations(
	ordered: readonly AdminIllustration[],
	timingsById: ReadonlyMap<string, IllustrationTimingInfo>
): AdminIllustration[] {
	return ordered.filter((illustration) => !timingsById.has(illustration.id));
}

export const ILLUSTRATION_UPLOAD_LIMIT = 80;

export function groupTracksByChapter(
	tracks: readonly AdminArchiveTrack[]
): Record<string, AdminArchiveTrack[]> {
	const map: Record<string, AdminArchiveTrack[]> = Object.create(null);
	for (const track of tracks) {
		const list = map[track.chapterId];
		if (list) list.push(track);
		else map[track.chapterId] = [track];
	}
	return map;
}

/** Move a dragged book onto another book's position; null when an id is unknown. */
export function moveBookOrder(
	bookIds: readonly string[],
	sourceId: string,
	targetId: string
): string[] | null {
	const ids = [...bookIds];
	const from = ids.indexOf(sourceId);
	const to = ids.indexOf(targetId);
	if (from < 0 || to < 0) return null;
	ids.splice(from, 1);
	ids.splice(to, 0, sourceId);
	return ids;
}

/** Insert the dragged illustration at the drop index of the movable list. */
export function applyIllustrationDrop(
	ids: readonly string[],
	sourceId: string,
	insertAt: number
): string[] | null {
	const next = [...ids];
	const from = next.indexOf(sourceId);
	if (from === -1) return null;
	next.splice(from, 1);
	const target = Math.max(0, Math.min(next.length, from < insertAt ? insertAt - 1 : insertAt));
	next.splice(target, 0, sourceId);
	return next;
}

export interface DropCardRect {
	left: number;
	top: number;
	right: number;
	bottom: number;
	width: number;
}

export interface DropCard {
	id: string;
	rect: DropCardRect;
}

/**
 * Index in the movable list where an illustration would land. Mirrors the DOM
 * measurement made during pointer drag: an explicit hit wins, otherwise the
 * closest card (ties keep the first one) decides left/right half.
 */
export function illustrationDropIndex(
	ids: readonly string[],
	cards: readonly DropCard[],
	clientX: number,
	clientY: number,
	hitId: string | null
): number {
	if (cards.length === 0) return 0;
	if (hitId) {
		const index = ids.indexOf(hitId);
		const hit = cards.find((card) => card.id === hitId);
		if (index !== -1 && hit) {
			return clientX > hit.rect.left + hit.rect.width / 2 ? index + 1 : index;
		}
	}
	let closestIndex = ids.length;
	let closestDistance = Number.POSITIVE_INFINITY;
	let closestAfter = false;
	for (const [position, card] of cards.entries()) {
		const rect = card.rect;
		const dx = Math.max(rect.left - clientX, 0, clientX - rect.right);
		const dy = Math.max(rect.top - clientY, 0, clientY - rect.bottom);
		const distance = Math.hypot(dx, dy);
		if (distance < closestDistance) {
			closestDistance = distance;
			closestIndex = position;
			closestAfter = clientX > rect.left + rect.width / 2;
		}
	}
	return closestAfter ? closestIndex + 1 : closestIndex;
}

export function isIllustrationImageFile(file: { type: string; name: string }): boolean {
	return file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif)$/i.test(file.name);
}

export function fileNameFromUrl(url: string): string {
	if (!url) return '—';
	try {
		const parsed = new URL(url, 'http://local');
		return decodeURIComponent(parsed.pathname.split('/').pop() ?? '') || url;
	} catch {
		return url;
	}
}

/** Scroll a horizontal strip so the selected card is centered, without moving the page. */
export function scrollSelectedIntoView(
	container: HTMLDivElement | null,
	attribute: 'data-book-id' | 'data-volume-id',
	id: string | undefined
): void {
	if (!container || !id) return;
	requestAnimationFrame(() => {
		const target = container.querySelector<HTMLElement>(`[${attribute}="${CSS.escape(id)}"]`);
		if (!target) return;
		// Scroll the strip itself: scrollIntoView also drags the page, which is
		// what threw the admin to another section after every autosave.
		const containerRect = container.getBoundingClientRect();
		const targetRect = target.getBoundingClientRect();
		const left =
			container.scrollLeft +
			(targetRect.left - containerRect.left) -
			(containerRect.width - targetRect.width) / 2;
		container.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
	});
}

export interface ContentSearchBookHit {
	id: string;
	title: string;
	coverUrl: string | null;
	blurhash: string | null;
	status: string | null;
}

export interface ContentSearchVolumeHit {
	id: string;
	title: string;
	volumeNumber: number | null;
	bookId: string;
	bookTitle: string;
}

export interface ContentSearchChapterHit {
	id: string;
	title: string;
	chapterNumber: number;
	durationSeconds: number;
	bookId: string;
	bookTitle: string;
	volumeId: string;
	volumeTitle: string;
	volumeNumber: number | null;
}

export interface ContentSearchTrackHit {
	id: string;
	title: string;
	versionId: string;
	durationSeconds: number;
	chapterId: string;
	chapterTitle: string;
	chapterNumber: number;
	bookId: string;
	bookTitle: string;
	volumeId: string;
	volumeTitle: string;
	volumeNumber: number | null;
}

export interface ContentSearchIllustrationHit {
	id: string;
	caption: string | null;
	imageUrl: string;
	blurhash: string | null;
	sortOrder: number;
	bookId: string;
	bookTitle: string;
	volumeId: string;
	volumeTitle: string;
	volumeNumber: number | null;
}

/** Shape of the server-side search block (`data.search`) in admin-content-page. */
export interface ContentSearchData {
	q: string;
	books: ContentSearchBookHit[];
	volumes: ContentSearchVolumeHit[];
	chapters: ContentSearchChapterHit[];
	tracks: ContentSearchTrackHit[];
	illustrations: ContentSearchIllustrationHit[];
	total: number;
}
