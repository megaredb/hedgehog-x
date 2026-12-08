export interface RateLimiter {
	allow(key: string, now?: number): boolean;
	/** Tokens left in the current window without consuming any of them. */
	remaining(key: string, now?: number): number;
}

/** Small in-process limiter for destructive user actions. */
export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
	const buckets = new Map<string, { count: number; resetAt: number }>();
	return {
		allow(key, now = Date.now()) {
			const bucket = buckets.get(key);
			if (!bucket || bucket.resetAt <= now) {
				buckets.set(key, { count: 1, resetAt: now + windowMs });
				if (buckets.size > 5000) {
					for (const [name, value] of buckets) {
						if (value.resetAt <= now) buckets.delete(name);
					}
				}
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
