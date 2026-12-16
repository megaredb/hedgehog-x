export interface RateLimiter {
	allow(key: string, now?: number): boolean;
	/** Tokens left in the current window without consuming any of them. */
	remaining(key: string, now?: number): number;
}

export interface RateLimiterOptions {
	maxEntries?: number;
	mode?: 'fixed' | 'sliding';
}

const DEFAULT_MAX_ENTRIES = 5_000;

function evictOldest<K, V>(map: Map<K, V>, maxEntries: number): void {
	while (map.size >= maxEntries) {
		const oldest = map.keys().next().value;
		if (oldest === undefined) break;
		map.delete(oldest);
	}
}

/**
 * Bounded in-process rate limiter supporting fixed and sliding windows.
 * Uses Map insertion order to evict expired or oldest buckets so memory stays capped.
 */
export function createRateLimiter(
	limit: number,
	windowMs: number,
	options: RateLimiterOptions = {}
): RateLimiter {
	const maxEntries = Math.max(1, options.maxEntries ?? DEFAULT_MAX_ENTRIES);
	const mode = options.mode ?? 'fixed';

	if (mode === 'sliding') {
		const buckets = new Map<string, number[]>();
		return {
			allow(key, now = Date.now()) {
				const existing = (buckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
				if (existing.length >= limit) {
					buckets.delete(key);
					buckets.set(key, existing);
					return false;
				}
				existing.push(now);
				buckets.delete(key);
				if (buckets.size >= maxEntries) {
					for (const [name, list] of buckets) {
						const fresh = list.filter((ts) => now - ts < windowMs);
						if (fresh.length === 0) buckets.delete(name);
						else buckets.set(name, fresh);
					}
					evictOldest(buckets, maxEntries);
				}
				buckets.set(key, existing);
				return true;
			},
			remaining(key, now = Date.now()) {
				const existing = buckets.get(key);
				if (!existing) return limit;
				const active = existing.filter((ts) => now - ts < windowMs).length;
				return Math.max(0, limit - active);
			}
		};
	}

	const buckets = new Map<string, { count: number; resetAt: number }>();
	return {
		allow(key, now = Date.now()) {
			const bucket = buckets.get(key);
			if (!bucket || bucket.resetAt <= now) {
				buckets.delete(key);
				if (buckets.size >= maxEntries) {
					for (const [name, value] of buckets) {
						if (value.resetAt <= now) buckets.delete(name);
					}
					evictOldest(buckets, maxEntries);
				}
				buckets.set(key, { count: 1, resetAt: now + windowMs });
				return true;
			}
			if (bucket.count >= limit) return false;
			bucket.count += 1;
			return true;
		},
		remaining(key, now = Date.now()) {
			const bucket = buckets.get(key);
			if (!bucket || bucket.resetAt <= now) return limit;
			return Math.max(0, limit - bucket.count);
		}
	};
}
