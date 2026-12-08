export interface VolumeStats {
	likes?: number;
	listenedSeconds?: number;
	chapterLikes?: Record<string, number>;
}

const CACHE_TTL_MS = 30_000;
const cache = new Map<string, { data: VolumeStats; at: number }>();
const inFlight = new Map<string, Promise<VolumeStats | null>>();

/** One request per volume for VolumeHeader + VolumeChaptersTab. */
export async function loadVolumeStats(
	volumeId: string,
	options: { force?: boolean; maxAgeMs?: number } = {}
): Promise<VolumeStats | null> {
	const now = Date.now();
	const cached = cache.get(volumeId);
	if (!options.force && cached && now - cached.at < (options.maxAgeMs ?? CACHE_TTL_MS)) {
		return cached.data;
	}

	const pending = inFlight.get(volumeId);
	if (!options.force && pending) return pending;

	const request = fetch('/api/volumes/' + encodeURIComponent(volumeId) + '/stats', {
		cache: 'no-store'
	})
		.then(async (response) => {
			if (!response.ok) return null;
			return (await response.json()) as VolumeStats;
		})
		.then((data) => {
			if (data) cache.set(volumeId, { data, at: Date.now() });
			return data;
		})
		.catch(() => null)
		.finally(() => inFlight.delete(volumeId));

	inFlight.set(volumeId, request);
	return request;
}

export function invalidateVolumeStats(volumeId?: string): void {
	if (volumeId) cache.delete(volumeId);
	else cache.clear();
}
