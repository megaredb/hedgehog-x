import type { EnrichedHistoryEntry } from '$lib/features/client';
import type { OfflineHistoryEntry, OfflineProgress } from '$lib/features/offline-db';
import { strings } from '$lib/shared/constants';

export type HistoryViewEntry = EnrichedHistoryEntry & { isLegacy?: boolean };
export type LegacyHistoryEntry = OfflineHistoryEntry & { isLegacy: true };

export interface HistoryProgress {
	duration: number;
	percent: number;
	isFinished: boolean;
}

export interface HistoryDayGroup<T> {
	heading: string;
	items: T[];
}

/** Fallback history entry for users who only have the old progress table. */
export function legacyProgressToHistory(progress: OfflineProgress): LegacyHistoryEntry {
	return {
		id: 'legacy:' + progress.chapterId,
		chapterId: progress.baseChapterId ?? progress.chapterId,
		versionId: progress.versionId ?? 'default',
		startedAt: progress.updatedAt || 0,
		endedAt: progress.updatedAt || 0,
		startPositionSeconds: 0,
		endPositionSeconds: progress.progressSeconds,
		listenedSeconds: 0,
		isCompleted: progress.isCompleted,
		broadcastId: progress.broadcastId,
		broadcastLive: progress.broadcastLive,
		broadcastTitle: progress.broadcastTitle,
		broadcastBookTitle: progress.broadcastBookTitle,
		broadcastVolumeTitle: progress.broadcastVolumeTitle,
		broadcastCoverUrl: progress.broadcastCoverUrl,
		broadcastHref: progress.broadcastHref,
		broadcastDurationSeconds: progress.broadcastDurationSeconds,
		isLegacy: true
	};
}

/** The progress percentage and finished state shown on a history row. */
export function historyProgress(item: EnrichedHistoryEntry): HistoryProgress {
	const duration =
		item.broadcastDurationSeconds ||
		item.version?.durationSeconds ||
		item.chapter?.durationSeconds ||
		1;
	const percent = Math.min(100, Math.round((item.endPositionSeconds / duration) * 100));
	const isFinished = item.isCompleted || percent >= 95;
	return { duration, percent, isFinished };
}

export function historySessionTime(timestamp: number): string {
	if (!timestamp) return '';
	return new Date(timestamp).toLocaleTimeString('ru-RU', {
		hour: '2-digit',
		minute: '2-digit'
	});
}

/** Human hint about the time listened in the session; empty for tiny sessions. */
export function historyListenedDelta(seconds: number): string {
	if (!seconds || seconds < 30) return '';
	const mins = Math.round(seconds / 60);
	if (mins < 1) return '';
	if (mins < 60) return `${strings.history.listenedPrefix} ${mins} мин`;
	const hours = Math.floor(mins / 60);
	const rest = mins % 60;
	return rest > 0
		? `${strings.history.listenedPrefix} ${hours} ч ${rest} мин`
		: `${strings.history.listenedPrefix} ${hours} ч`;
}

/** Resume link of a broadcast session: completed broadcasts restart from the beginning. */
export function broadcastResumeHref(
	item: Pick<EnrichedHistoryEntry, 'broadcastHref' | 'isCompleted' | 'endPositionSeconds'>,
	autoplay = false
): string {
	if (!item.broadcastHref) return '#';
	const target = item.isCompleted ? 0 : Math.max(0, Math.floor(item.endPositionSeconds));
	const separator = item.broadcastHref.includes('?') ? '&' : '?';
	return `${item.broadcastHref}${separator}t=${encodeURIComponent(String(target))}${autoplay ? '&autoplay=1' : ''}`;
}

/** Starting position of a chapter resume: completed chapters restart from the beginning. */
export function historyResumePosition(
	item: Pick<EnrichedHistoryEntry, 'isCompleted' | 'endPositionSeconds'>
): number {
	return item.isCompleted ? 0 : item.endPositionSeconds;
}

/** Groups consecutive history rows by their day heading (the list is already sorted by recency). */
export function groupHistoryByDay<T extends { endedAt?: number }>(
	items: readonly T[],
	headingFor: (timestamp: number) => string
): HistoryDayGroup<T>[] {
	const groups: HistoryDayGroup<T>[] = [];
	for (const item of items) {
		const heading = item.endedAt ? headingFor(item.endedAt) : 'Ранее';
		const last = groups[groups.length - 1];
		if (last && last.heading === heading) last.items.push(item);
		else groups.push({ heading, items: [item] });
	}
	return groups;
}
