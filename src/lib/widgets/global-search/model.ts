import type { SearchResultGroup, SearchResultItem } from '$lib/shared/lib/search';

export interface SearchHighlightPart {
	text: string;
	match: boolean;
}

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Splits a result title into plain/matched parts for safe (no {@html}) highlighting.
 * Every whitespace-separated query token is highlighted, longest tokens first.
 */
export function highlightSearchParts(text: string, query: string): SearchHighlightPart[] {
	if (!text) return [];
	const tokens = query
		.trim()
		.split(/\s+/)
		.filter(Boolean)
		.sort((a, b) => b.length - a.length)
		.map(escapeRegExp);
	if (tokens.length === 0) return [{ text, match: false }];
	const pattern = new RegExp(tokens.join('|'), 'gi');
	const parts: SearchHighlightPart[] = [];
	let last = 0;
	for (const match of text.matchAll(pattern)) {
		const start = match.index ?? 0;
		if (start > last) parts.push({ text: text.slice(last, start), match: false });
		if (match[0].length > 0) parts.push({ text: match[0], match: true });
		last = start + match[0].length;
	}
	if (last < text.length) parts.push({ text: text.slice(last), match: false });
	return parts;
}

export function flattenSearchGroups(groups: SearchResultGroup[]): SearchResultItem[] {
	return groups.flatMap((group) => group.items);
}

/** Wraps around: ArrowDown from the last result jumps to the first one. */
export function moveSearchIndex(index: number, delta: number, total: number): number {
	if (total <= 0) return 0;
	const next = index + delta;
	return ((next % total) + total) % total;
}

export function clampSearchIndex(index: number, total: number): number {
	if (total <= 0) return 0;
	return Math.min(Math.max(index, 0), total - 1);
}
