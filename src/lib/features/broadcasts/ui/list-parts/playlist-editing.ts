import type { BroadcastPlaylistResolvedRow, BroadcastPlaylistRow } from '$lib/entities/broadcast';

export interface PlaylistSelectionMerge {
	items: BroadcastPlaylistRow[];
	changed: boolean;
}

/**
 * Applies the dialog's whole chapter selection to the editor rows: kept rows keep
 * their order and version, new chapters are appended with the default version up to
 * the programme limit. `changed` is false when nothing but the same row objects
 * would be emitted, so the editor can skip onChange and the live announcement.
 */
export function mergePlaylistSelection(
	items: readonly BroadcastPlaylistRow[],
	chapterIds: readonly string[],
	maxItems: number,
	createKey: () => string
): PlaylistSelectionMerge {
	const selected = new Set(chapterIds);
	const existingIds = new Set(items.map((item) => item.chapterId));
	const kept = items.filter((item) => selected.has(item.chapterId));
	const additions = chapterIds
		.filter((chapterId) => !existingIds.has(chapterId))
		.slice(0, Math.max(0, maxItems - kept.length));
	const added: BroadcastPlaylistRow[] = additions.map((chapterId) => ({
		key: `new-${createKey()}`,
		chapterId,
		versionId: 'default'
	}));
	const next = [...kept, ...added];
	const changed = next.length !== items.length || next.some((item, index) => item !== items[index]);
	return { items: next, changed };
}

/** Moves one programme row; returns null when the drop cannot change the order. */
export function movePlaylistItem(
	items: readonly BroadcastPlaylistRow[],
	from: number,
	to: number
): BroadcastPlaylistRow[] | null {
	if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return null;
	const next = [...items];
	const [moved] = next.splice(from, 1);
	if (!moved) return null;
	next.splice(to, 0, moved);
	return next;
}

/** Switches the voice version of one row; an empty id means the original version. */
export function changePlaylistItemVersion(
	items: readonly BroadcastPlaylistRow[],
	index: number,
	versionId: string
): BroadcastPlaylistRow[] | null {
	const normalized = versionId || 'default';
	if (index < 0 || index >= items.length) return null;
	if (items[index]?.versionId === normalized) return null;
	return items.map((item, itemIndex) =>
		itemIndex === index ? { ...item, versionId: normalized } : item
	);
}

export function removePlaylistItem(
	items: readonly BroadcastPlaylistRow[],
	index: number
): BroadcastPlaylistRow[] {
	return items.filter((_, itemIndex) => itemIndex !== index);
}

export function playlistRowLabel(
	row: Pick<BroadcastPlaylistResolvedRow, 'chapterNumber' | 'title'>,
	unknownTitle: string
): string {
	const title = row.title || unknownTitle;
	return row.chapterNumber != null ? `${row.chapterNumber}. ${title}` : title;
}

export function playlistRowBreadcrumb(
	row: Pick<BroadcastPlaylistResolvedRow, 'bookTitle' | 'volumeTitle'>
): string {
	return [row.bookTitle, row.volumeTitle].filter(Boolean).join(' · ');
}
