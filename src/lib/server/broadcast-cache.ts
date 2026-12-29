/** Shared bounded TTL map contract: purge expired entries, then evict the oldest until under maxSize. */
export function setBoundedCache<T extends { expiresAt: number }>(
	cache: Map<string, T>,
	key: string,
	value: T,
	maxSize: number
): void {
	const now = Date.now();
	if (cache.size >= maxSize) {
		for (const [k, entry] of cache) {
			if (entry.expiresAt <= now) cache.delete(k);
		}
	}
	while (cache.size >= maxSize) {
		const oldestKey = cache.keys().next().value;
		if (oldestKey === undefined) break;
		cache.delete(oldestKey);
	}
	cache.set(key, value);
}
