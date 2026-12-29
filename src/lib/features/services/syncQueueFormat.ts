import type { SyncItem } from '$lib/features/offline-db';
import { formatDuration } from '$lib/shared/lib/utils';

export type SyncStateStatus = 'idle' | 'syncing' | 'error' | 'offline';

/**
 * Show the header pending-count badge only when offline, on error, or after
 * items have waited longer than the normal 30s online playback batch window.
 */
export const HEADER_BADGE_DELAY_MS = 35_000;

/** Stable chronological order for sync queue entries (timestamp, then id). */
export function compareSyncQueueOrder(
	a: Pick<SyncItem, 'timestamp' | 'id'>,
	b: Pick<SyncItem, 'timestamp' | 'id'>
): number {
	return (a.timestamp ?? 0) - (b.timestamp ?? 0) || (a.id ?? 0) - (b.id ?? 0);
}

export function shouldShowHeaderBadge(input: {
	status: SyncStateStatus;
	isSyncing: boolean;
	pendingItems: ReadonlyArray<{ timestamp: number }>;
	now?: number;
}): boolean {
	if (input.isSyncing || input.status === 'error') return true;
	if (input.pendingItems.length === 0) return false;
	if (input.status === 'offline') return true;
	const now = input.now ?? Date.now();
	return input.pendingItems.some((item) => now - item.timestamp >= HEADER_BADGE_DELAY_MS);
}

export interface SyncQueueItemView {
	id: number;
	action: SyncItem['action'];
	label: string;
	detail: string;
	timestamp: number;
}

export function formatSyncQueueItem(
	item: SyncItem,
	lookups: {
		chapterTitles?: Map<string, string>;
		volumeTitles?: Map<string, string>;
	} = {}
): SyncQueueItemView | null {
	if (item.id === undefined) return null;
	const payload = (item.payload && typeof item.payload === 'object' ? item.payload : {}) as Record<
		string,
		unknown
	>;
	const chapterTitles = lookups.chapterTitles;
	const volumeTitles = lookups.volumeTitles;

	switch (item.action) {
		case 'UPDATE_PROGRESS': {
			const updates = Array.isArray(item.payload) ? item.payload : [payload];
			const last = (updates[updates.length - 1] ?? {}) as Record<string, unknown>;
			const chapterId = typeof last.chapterId === 'string' ? last.chapterId : '';
			const chapterTitle = chapterTitles?.get(chapterId) ?? (chapterId || 'Глава');
			const sec = Number(last.progressSeconds ?? 0);
			return {
				id: item.id,
				action: item.action,
				label: `Прогресс · ${chapterTitle}`,
				detail:
					updates.length > 1
						? `${updates.length} гл. · последняя на ${formatDuration(sec)}`
						: `Позиция ${formatDuration(sec)}`,
				timestamp: item.timestamp
			};
		}
		case 'LIKE_VOLUME':
		case 'UNLIKE_VOLUME': {
			const volumeId = String(payload.volumeId ?? payload.id ?? '');
			const title = volumeTitles?.get(volumeId) ?? (volumeId || 'Том');
			return {
				id: item.id,
				action: item.action,
				label: item.action === 'LIKE_VOLUME' ? `Лайк тома · ${title}` : `Снятие лайка · ${title}`,
				detail: 'Ожидает отправки на сервер',
				timestamp: item.timestamp
			};
		}
		case 'LIKE_CHAPTER':
		case 'UNLIKE_CHAPTER': {
			const chapterId = String(payload.chapterId ?? payload.id ?? '');
			const title = chapterTitles?.get(chapterId) ?? (chapterId || 'Глава');
			return {
				id: item.id,
				action: item.action,
				label: item.action === 'LIKE_CHAPTER' ? `Лайк главы · ${title}` : `Снятие лайка · ${title}`,
				detail: 'Ожидает отправки на сервер',
				timestamp: item.timestamp
			};
		}
		case 'ADD_BOOKMARK':
		case 'REMOVE_BOOKMARK': {
			const chapterId = String(payload.chapterId ?? '');
			const chapterTitle = chapterTitles?.get(chapterId) ?? (chapterId || 'Глава');
			const sec = Number(payload.timestampSeconds ?? 0);
			const note = typeof payload.note === 'string' ? payload.note.trim() : '';
			return {
				id: item.id,
				action: item.action,
				label:
					item.action === 'ADD_BOOKMARK'
						? `Закладка · ${chapterTitle} (${formatDuration(sec)})`
						: `Удаление закладки · ${chapterTitle}`,
				detail: note ? `«${note.slice(0, 60)}»` : 'Ожидает отправки на сервер',
				timestamp: item.timestamp
			};
		}
		case 'UPSERT_HISTORY': {
			const chapterId = String(payload.chapterId ?? '');
			const chapterTitle = chapterTitles?.get(chapterId) ?? (chapterId || 'Глава');
			const sec = Number(payload.endPositionSeconds ?? 0);
			return {
				id: item.id,
				action: item.action,
				label: `История · ${chapterTitle}`,
				detail: `До ${formatDuration(sec)}`,
				timestamp: item.timestamp
			};
		}
		case 'UPDATE_BROADCAST_PROGRESS': {
			const title =
				typeof payload.title === 'string' && payload.title.trim()
					? payload.title.trim()
					: 'Трансляция';
			const sec = Number(payload.positionSeconds ?? 0);
			return {
				id: item.id,
				action: item.action,
				label: `Прогресс трансляции · ${title}`,
				detail: `Позиция ${formatDuration(sec)}`,
				timestamp: item.timestamp
			};
		}
		case 'UPDATE_PREFERENCES': {
			const keys = Object.keys(payload).filter((k) => k !== 'updatedAt' && k !== 'fieldTimestamps');
			const labelMap: Record<string, string> = {
				theme: 'тема',
				sidebarCollapsed: 'сайдбар',
				seekStep: 'шаг перемотки',
				playbackRate: 'скорость',
				autoAdvance: 'автопереход',
				wakeLock: 'подсветка экрана',
				reduceMotion: 'снижение анимаций',
				volume: 'громкость',
				lastPlayerState: 'позиция мини-плеера'
			};
			const readable = keys.map((k) => labelMap[k] ?? k).join(', ');
			return {
				id: item.id,
				action: item.action,
				label: 'Настройки приложения',
				detail: readable || 'Предпочтения пользователя',
				timestamp: item.timestamp
			};
		}
		case 'LISTEN_SESSION': {
			const sec = Number(payload.listenedSeconds ?? payload.durationSeconds ?? 0);
			return {
				id: item.id,
				action: item.action,
				label: 'Статистика прослушивания',
				detail: `${Math.max(0, Math.round(sec))} с`,
				timestamp: item.timestamp
			};
		}
	}
}
