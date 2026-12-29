export const CACHE_CONTROL = {
	/** Auth-scoped or otherwise per-user responses. Never store or share. */
	privateNoStore: 'private, no-store',
	/** Public resources that must always revalidate (ETag). */
	publicRevalidate: 'public, max-age=0, must-revalidate',
	/** Small public aggregate with a short freshness window. */
	publicShort: 'public, max-age=5, stale-while-revalidate=30'
} as const;

export type CachePolicy = keyof typeof CACHE_CONTROL;

/** Builds response headers with a single canonical Cache-Control policy. */
export function cacheHeaders(
	policy: CachePolicy,
	extra: Record<string, string> = {}
): Record<string, string> {
	return { 'Cache-Control': CACHE_CONTROL[policy], ...extra };
}
