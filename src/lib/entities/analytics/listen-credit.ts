/**
 * Server-side credit policy for listening analytics.
 *
 * A client heartbeat is a claim, not a measurement: without a ceiling one account
 * can submit batches of 300s chunks around the clock. We credit at most a small
 * multiple of the chapter audio duration per listener/chapter/day, which keeps
 * legitimate full listens and a replay or two while bounding forged volume.
 */
export const LISTEN_DAILY_CREDIT_FACTOR = 2;
/** Short chapters still get one minute so pauses/replays are not cut off. */
export const LISTEN_DAILY_CREDIT_MIN_SECONDS = 60;
/** Used only when the chapter has no known duration; a conservative one-hour cap. */
export const LISTEN_DAILY_CREDIT_FALLBACK_SECONDS = 60 * 60;
/** No single listener can legitimately credit more than a full day to one chapter. */
export const LISTEN_DAILY_CREDIT_MAX_SECONDS = 24 * 60 * 60;

/** Maximum seconds accepted for one listener/chapter/analytics day. */
export function computeDailyListenCreditCap(durationSeconds: number | null | undefined): number {
	const duration = Number(durationSeconds);
	if (!Number.isFinite(duration) || duration <= 0) {
		return LISTEN_DAILY_CREDIT_FALLBACK_SECONDS;
	}
	const scaled = Math.ceil(duration * LISTEN_DAILY_CREDIT_FACTOR);
	return Math.max(
		LISTEN_DAILY_CREDIT_MIN_SECONDS,
		Math.min(LISTEN_DAILY_CREDIT_MAX_SECONDS, scaled)
	);
}

/** Seconds to credit for this chunk after the already-credited daily usage. */
export function planListenCredit(
	usedSeconds: number,
	requestedSeconds: number,
	capSeconds: number
): number {
	const used = Math.max(0, Math.floor(Number(usedSeconds) || 0));
	const requested = Math.max(0, Math.floor(Number(requestedSeconds) || 0));
	const cap = Math.max(0, Math.floor(Number(capSeconds) || 0));
	if (requested === 0 || cap <= used) return 0;
	return Math.min(requested, cap - used);
}

/** Share of the requested chunk that survived the daily cap (0..1). */
export function listenCreditScale(creditedSeconds: number, requestedSeconds: number): number {
	if (!(requestedSeconds > 0)) return 0;
	return Math.max(0, Math.min(1, creditedSeconds / requestedSeconds));
}
