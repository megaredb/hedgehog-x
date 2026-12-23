/** Hard cap for one downloaded audio file; matches the server MAX_AUDIO_BYTES (500 MiB). */
export const MAX_DOWNLOAD_BYTES = 500 * 1024 * 1024;

/** Safe Content-Length parser; missing/invalid headers mean unknown size. */
export function parseContentLength(value: string | null): number {
	if (!value) return 0;
	const parsed = Number.parseInt(value, 10);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/** Keep a safety reserve so downloads don't fill the whole quota. */
export function hasEnoughDownloadSpace(
	availableBytes: number,
	requiredBytes: number,
	reserveBytes = 50 * 1024 * 1024
): boolean {
	if (!Number.isFinite(availableBytes) || !Number.isFinite(requiredBytes)) return true;
	return availableBytes >= requiredBytes + reserveBytes;
}

export interface DownloadQuotaEstimate {
	quota?: number;
	usage?: number;
}

/**
 * Checks the origin quota with the safety reserve. A fresh profile has
 * `usage === 0`, which is a valid number and must not skip the check. Returns
 * true when the browser cannot provide a finite quota estimate.
 */
export function hasEnoughQuotaForDownload(
	estimate: DownloadQuotaEstimate | null | undefined,
	requiredBytes: number,
	reserveBytes = 50 * 1024 * 1024
): boolean {
	if (!estimate || typeof estimate.quota !== 'number' || !Number.isFinite(estimate.quota)) {
		return true;
	}
	const usage =
		typeof estimate.usage === 'number' && Number.isFinite(estimate.usage) ? estimate.usage : 0;
	const availableBytes = Math.max(0, estimate.quota - usage);
	return hasEnoughDownloadSpace(availableBytes, requiredBytes, reserveBytes);
}

/** True when a download size (declared or accumulated) is over the per-file cap. */
export function exceedsDownloadLimit(bytes: number, maxBytes = MAX_DOWNLOAD_BYTES): boolean {
	return Number.isFinite(bytes) && bytes > maxBytes;
}

/** Adds the cache-bypass marker used by the download pipeline. */
export function buildCorsUrl(url: string, baseUrl: string): string {
	const parsed = new URL(url, baseUrl);
	parsed.searchParams.set('_cors', '1');
	return parsed.toString();
}
