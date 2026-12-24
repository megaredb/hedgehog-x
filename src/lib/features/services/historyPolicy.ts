import { strings } from '$lib/shared/constants';

/** Gap threshold (ms) after which listening to the same chapter starts a new history session. */
export const HISTORY_SESSION_MERGE_WINDOW_MS = 30 * 60 * 1000;

export interface HistorySessionCandidate {
	chapterId: string;
	versionId?: string;
	endedAt: number;
	broadcastId?: string;
}

/**
 * Pure helper: decides whether an existing session should be extended instead of
 * creating a brand-new history entry.
 */
export function shouldContinueHistorySession(
	prev: HistorySessionCandidate | null,
	chapterId: string,
	versionId: string,
	broadcastId: string | undefined,
	nowMs: number
): boolean {
	if (!prev) return false;
	const recent =
		nowMs - prev.endedAt >= 0 && nowMs - prev.endedAt <= HISTORY_SESSION_MERGE_WINDOW_MS;
	if (!recent) return false;
	// A replay keeps one history record for the whole broadcast while its program time
	// and current item change; a chapter (non-broadcast) record is still keyed by
	// chapterId + versionId.
	if (broadcastId) return prev.broadcastId === broadcastId;
	if (prev.broadcastId) return false;
	return prev.chapterId === chapterId && (prev.versionId ?? 'default') === versionId;
}

/** Formats a day key (`YYYY-MM-DD` in local time) into a Russian date heading. */
export function formatHistoryDayHeading(timestamp: number, nowMs = Date.now()): string {
	const date = new Date(timestamp);
	const now = new Date(nowMs);
	const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
	const startOfEntry = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
	const diffDays = Math.round((startOfToday - startOfEntry) / 86_400_000);
	if (diffDays === 0) return strings.helpers.historyToday;
	if (diffDays === 1) return strings.helpers.historyYesterday;
	return date.toLocaleDateString('ru-RU', {
		day: 'numeric',
		month: 'long',
		year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric'
	});
}
