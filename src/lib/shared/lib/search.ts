/** Shared contract and pure helpers for the global site search (Spotlight-style). */
export const SEARCH_QUERY_MIN_LENGTH = 2;
export const SEARCH_QUERY_MAX_LENGTH = 100;
export const SEARCH_GROUP_LIMIT = 5;

export const SEARCH_GROUP_KEYS = [
	'books',
	'volumes',
	'chapters',
	'illustrations',
	'bookmarks',
	'pages',
	'menu',
	'settings',
	'interface',
	'admin'
] as const;

export type SearchGroupKey = (typeof SEARCH_GROUP_KEYS)[number];

/** Admin-only result scope: hide admin results, show only admin results, or both. */
export type SearchAdminMode = 'all' | 'exclude' | 'only';

export interface SearchResultItem {
	id: string;
	title: string;
	subtitle?: string;
	href: string;
	imageUrl?: string | null;
	blurhash?: string | null;
	/** Optional element id on the destination page to scroll into view. */
	anchor?: string;
}

export interface SearchResultGroup {
	key: SearchGroupKey;
	items: SearchResultItem[];
}

export interface SearchResponse {
	query: string;
	total: number;
	groups: SearchResultGroup[];
	spoilers?: boolean;
	adminMode?: SearchAdminMode;
}

/** Collapses whitespace before validating/searching; the raw URL value is never trusted. */
export function normalizeSearchQuery(value: string | null | undefined): string {
	return (value ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * Escapes LIKE wildcards so a literal `%`/`_`/`\` in the query cannot turn into a
 * pattern that matches unrelated content. PostgreSQL uses `\` as the escape char.
 */
export function searchLikePattern(query: string): string {
	return '%' + escapeSearchLike(query) + '%';
}

/** Literal LIKE pattern part: backslash, percent and underscore are escaped. */
export function escapeSearchLike(value: string): string {
	return value.replace(/[\\%_]/g, '\\$&');
}

/** Single-line snippet for result subtitles (site page intros, book descriptions). */
export function searchSnippet(value: string | null | undefined, maxLength = 120): string {
	const text = (value ?? '').replace(/\s+/g, ' ').trim();
	if (!text) return '';
	if (text.length <= maxLength) return text;
	return text.slice(0, Math.max(1, maxLength - 1)).trimEnd() + '…';
}

/** Every whitespace-separated token has to occur somewhere in the text. */
export function searchMatchesText(text: string, query: string): boolean {
	const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
	if (tokens.length === 0) return false;
	const haystack = text.toLowerCase();
	return tokens.every((token) => haystack.includes(token));
}
