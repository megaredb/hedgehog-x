/** Pure helpers shared by the public and admin broadcast lists. */

export const MAX_BROADCAST_SEARCH_LENGTH = 80;
export const BROADCAST_LIST_PREVIEW_LIMIT = 3;

/** Snapshot row from broadcast_items used for cards and search previews. */
export interface BroadcastListItemSnapshot {
	id: string;
	position: number;
	chapterId: string;
	versionId: string;
	title: string;
	chapterNumber: number;
	volumeId: string;
	volumeTitle: string;
	bookId: string;
	bookTitle: string;
	durationSeconds: number;
}

export interface BroadcastItemsView {
	count: number;
	current: BroadcastListItemSnapshot | null;
	preview: BroadcastListItemSnapshot[];
	hiddenCount: number;
	durationSeconds: number;
}

export function normalizeBroadcastSearch(value: unknown): string {
	if (typeof value !== 'string') return '';
	return value.trim().replace(/\s+/g, ' ').slice(0, MAX_BROADCAST_SEARCH_LENGTH);
}

/** Escapes LIKE wildcards so user input is matched literally by PostgreSQL ILIKE. */
export function escapeBroadcastSearch(value: string): string {
	return value.replace(/[\\%_]/g, (char) => '\\' + char);
}

export function broadcastSearchPattern(value: unknown): string | null {
	const normalized = normalizeBroadcastSearch(value);
	if (!normalized) return null;
	return `%${escapeBroadcastSearch(normalized)}%`;
}

function orderItems<T extends { position: number; id?: string }>(items: readonly T[]): T[] {
	return [...items].sort(
		(a, b) => a.position - b.position || String(a.id ?? '').localeCompare(String(b.id ?? ''))
	);
}

export function broadcastItemsDuration(items: readonly { durationSeconds: number }[]): number {
	let total = 0;
	for (const item of items) {
		const duration = Number(item.durationSeconds);
		if (Number.isFinite(duration) && duration > 0) total += duration;
	}
	return total;
}

/** Current/last played item (currentItemId) or the first program item as a fallback. */
export function resolveBroadcastItem<T extends { id: string; position: number }>(
	items: readonly T[],
	currentItemId: string | null | undefined
): T | null {
	const ordered = orderItems(items);
	if (ordered.length === 0) return null;
	if (currentItemId) {
		const current = ordered.find((item) => item.id === currentItemId);
		if (current) return current;
	}
	return ordered[0] ?? null;
}

export function getBroadcastItemsView(
	items: readonly BroadcastListItemSnapshot[],
	currentItemId: string | null | undefined,
	previewLimit = BROADCAST_LIST_PREVIEW_LIMIT
): BroadcastItemsView {
	const ordered = orderItems(items);
	const limit = Math.max(0, Math.trunc(previewLimit));
	const preview = ordered.slice(0, limit);
	return {
		count: ordered.length,
		current: resolveBroadcastItem(ordered, currentItemId),
		preview,
		hiddenCount: Math.max(0, ordered.length - preview.length),
		durationSeconds: broadcastItemsDuration(ordered)
	};
}

export function broadcastItemLabel(
	item: Pick<BroadcastListItemSnapshot, 'bookTitle' | 'volumeTitle' | 'title'>
): string {
	return [item.bookTitle, item.volumeTitle, item.title].filter(Boolean).join(' · ');
}
