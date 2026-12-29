import type { Track } from '$lib/entities/audio';
import type { OfflineChapter } from '$lib/features/offline-db';

export interface PlayerDownloadVersion {
	versionId: string;
	title: string;
	audioUrl: string;
	durationSeconds: number;
}

/** Offline-chapter-shaped fallback used while the Dexie lookup is not ready. */
export function downloadChapterFromTrack(track: Track): OfflineChapter {
	return {
		id: String(track.id),
		volumeId: String(track.volumeId ?? ''),
		chapterNumber: 0,
		title: track.title ?? '',
		audioUrl: track.url,
		durationSeconds: track.duration ?? 0,
		likesCount: 0
	};
}

/** A named audio version; the default version is addressed through the chapter. */
export function downloadVersionFromTrack(
	track: Track | null | undefined
): PlayerDownloadVersion | undefined {
	if (!track || !track.versionId || track.versionId === 'default') return undefined;
	return {
		versionId: track.versionId,
		title: track.title ?? '',
		audioUrl: track.url,
		durationSeconds: track.duration ?? 0
	};
}
