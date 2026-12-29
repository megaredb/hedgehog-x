import type {
	OfflineBook,
	OfflineChapter,
	OfflineDownload,
	OfflineVolume
} from '$lib/features/offline-db';
import type { DownloadStats } from '../model/downloadManager.svelte';

/** Строка загрузки с уже рассчитанным прогрессом — вход для презентационных частей. */
export interface DownloadChapterItem {
	chapter: OfflineChapter;
	download: OfflineDownload;
	stats: DownloadStats;
}

/** Одна группа аккордеона: том + версия озвучки. */
export interface DownloadGroup {
	volumeId: string;
	versionId: string;
	volume?: OfflineVolume;
	book?: OfflineBook;
	items: DownloadChapterItem[];
	totalBytes: number;
	hasMultipleVersions: boolean;
}

export interface DownloadGroupSourceItem {
	chapter: OfflineChapter;
	download: OfflineDownload;
}

/** Наборы id, по которым строка главы показывает бейдж replay/чата. */
export interface DownloadReplayMarkers {
	replayChapterIds: ReadonlySet<string>;
	replayChatChapterIds: ReadonlySet<string>;
	broadcastChatChapterIds: ReadonlySet<string>;
}

/**
 * Группирует главы загрузок по тому и версии озвучки. Чистая функция:
 * состояние/менеджер остаются в page-контейнере, сюда приходят только данные.
 */
export function groupDownloadChapters(
	sourceItems: readonly DownloadGroupSourceItem[],
	volumes: ReadonlyMap<string, OfflineVolume>,
	books: ReadonlyMap<string, OfflineBook>,
	getStats: (download: OfflineDownload) => DownloadStats,
	hasMultipleVersions: (volumeId: string) => boolean = () => false
): DownloadGroup[] {
	const groups = new Map<string, DownloadGroup>();

	for (const item of sourceItems) {
		const volumeId = item.download.volumeId || item.chapter.volumeId;
		const versionId = item.download.versionId ?? 'default';
		const key = `${volumeId}:${versionId}`;
		let group = groups.get(key);
		if (!group) {
			const volume = volumes.get(volumeId);
			group = {
				volumeId,
				versionId,
				volume,
				book: volume ? books.get(volume.bookId) : undefined,
				items: [],
				totalBytes: 0,
				hasMultipleVersions: hasMultipleVersions(volumeId)
			};
			groups.set(key, group);
		}

		const stats = getStats(item.download);
		group.items.push({ ...item, stats });
		group.totalBytes +=
			stats.totalBytes || item.download.totalBytes || item.chapter.audioSizeBytes || 0;
	}

	return Array.from(groups.values());
}
