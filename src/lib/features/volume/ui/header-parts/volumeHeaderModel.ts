import { isBroadcastProgressKey, splitAudioVersionKey } from '$lib/entities/audio';
import { strings } from '$lib/shared/constants';
import { decimalHours, formatBytes, formatStatNumber, pluralRu } from '$lib/shared/lib/utils';

/** Audio versions that belong to a volume (the default one is always present). */
export interface VolumeVersionOption {
	id: string;
	label: string;
}

export interface VolumeChapterVersion {
	chapterId: string;
	versionId: string;
	title: string;
	audioUrl: string;
	durationSeconds: number;
	audioSizeBytes?: number | null;
}

export interface VolumeProgressRecord {
	chapterId: string;
	progressSeconds: number;
	isCompleted: boolean | null;
	broadcastId?: string;
	baseChapterId?: string;
}

export interface VolumeDownloadRecord {
	chapterId: string;
	baseChapterId?: string;
	volumeId?: string;
	versionId?: string;
	status: string;
}

export interface AudioSizeSource {
	audioUrl: string;
	audioSizeBytes?: number | null;
}

export interface ListenedStats {
	percent: number;
	completedChapters: number;
}

export type VolumeDownloadAction = 'delete' | 'manage' | 'download';

export function buildAvailableVersions(
	chapterVersions: ReadonlyArray<Pick<VolumeChapterVersion, 'versionId'>>
): VolumeVersionOption[] {
	const versions: VolumeVersionOption[] = [{ id: 'default', label: strings.books.newVersionLabel }];
	for (const version of chapterVersions) {
		if (!version.versionId || versions.some((item) => item.id === version.versionId)) continue;
		versions.push({
			id: version.versionId,
			label: version.versionId === 'old' ? strings.books.oldVersionLabel : version.versionId
		});
	}
	return versions;
}

/** Compact «1,2к / 3,4 м» or the exact ru-RU number for the expanded state. */
export function formatCompactStat(value: number, full: boolean): string {
	if (full) return formatStatNumber(value);
	if (value >= 1_000_000)
		return `${formatStatNumber(value / 1_000_000)} ${strings.volume.statMillionShort}`;
	if (value >= 1000) return `${formatStatNumber(value / 1000)}${strings.volume.statThousandShort}`;
	return formatStatNumber(value);
}

export function formatOverallListenTime(seconds: number, full: boolean): string {
	const safe = Math.max(0, Math.floor(seconds));
	if (safe < 60) return `${Math.floor(safe)} ${strings.volume.statSecShort}`;
	if (safe < 3600) return `${formatStatNumber(safe / 60)} ${strings.volume.statMinShort}`;
	return `${formatCompactStat(decimalHours(safe), full)} ${strings.volume.statHourShort}`;
}

export function formatTotalDuration(seconds: number): string {
	if (!seconds || seconds <= 0) return `0 ${strings.volume.statMinShort}`;
	const totalMins = Math.round(seconds / 60);
	const hours = Math.floor(totalMins / 60);
	const mins = totalMins % 60;
	if (hours <= 0) return `${Math.max(1, mins)} ${strings.volume.statMinShort}`;
	return mins > 0
		? `${hours} ${strings.volume.statHourShort} ${mins} ${strings.volume.statMinShort}`
		: `${hours} ${strings.volume.statHourShort}`;
}

export function totalChapterDuration(
	chapters: ReadonlyArray<{ durationSeconds?: number }>
): number {
	return chapters.reduce((sum, chapter) => sum + (chapter.durationSeconds || 0), 0);
}

export function formatLikeStat(totalLikes: number, full: boolean, loaded: boolean): string {
	return loaded ? formatCompactStat(totalLikes, full) : '—';
}

export function formatLikeForms(totalLikes: number, full: boolean, loaded: boolean): string {
	if (loaded && !full && totalLikes >= 1000) return strings.volume.likeForms[2];
	return pluralRu(Math.floor(totalLikes), ...strings.volume.likeForms);
}

export function formatListenTimeStat(seconds: number, full: boolean, loaded: boolean): string {
	return loaded ? formatOverallListenTime(seconds, full) : '—';
}

/**
 * Merges server and local listening progress per chapter and turns it into the
 * volume percentage. Broadcast replay progress and version-qualified chapter keys
 * must not leak into the volume total.
 */
export function computeListenedStats(
	chapters: ReadonlyArray<{ id: string; durationSeconds?: number }>,
	serverProgress: ReadonlyArray<VolumeProgressRecord>,
	localProgress: ReadonlyArray<VolumeProgressRecord>
): ListenedStats {
	const totalDurationSeconds = totalChapterDuration(chapters);
	if (chapters.length === 0 || totalDurationSeconds <= 0) {
		return { percent: 0, completedChapters: 0 };
	}
	const bestByChapter = new Map<string, { seconds: number; completed: boolean }>();
	const merge = (chapterId: string, seconds: number, completed: boolean) => {
		const prev = bestByChapter.get(chapterId);
		bestByChapter.set(chapterId, {
			seconds: Math.max(prev?.seconds ?? 0, seconds),
			completed: Boolean(prev?.completed || completed)
		});
	};
	for (const progress of serverProgress) {
		merge(progress.chapterId, progress.progressSeconds, Boolean(progress.isCompleted));
	}
	for (const progress of localProgress) {
		if (progress.broadcastId || isBroadcastProgressKey(progress.chapterId)) continue;
		const baseId = progress.baseChapterId ?? splitAudioVersionKey(progress.chapterId).chapterId;
		merge(baseId, progress.progressSeconds, Boolean(progress.isCompleted));
	}
	let listenedSeconds = 0;
	let completedChapters = 0;
	for (const chapter of chapters) {
		const entry = bestByChapter.get(chapter.id);
		if (!entry) continue;
		if (entry.completed) {
			listenedSeconds += chapter.durationSeconds || 0;
			completedChapters += 1;
		} else {
			listenedSeconds += Math.min(chapter.durationSeconds || 0, Math.max(0, entry.seconds));
		}
	}
	return {
		percent: Math.min(100, Math.round((listenedSeconds / totalDurationSeconds) * 100)),
		completedChapters
	};
}

export function versionSizeBytes(
	versionId: string,
	chapters: ReadonlyArray<AudioSizeSource>,
	chapterVersions: ReadonlyArray<AudioSizeSource & { versionId: string }>,
	getProbedSize: (audioUrl: string) => number = () => 0
): number {
	const items =
		versionId === 'default'
			? chapters
			: chapterVersions.filter((item) => item.versionId === versionId);
	return items.reduce(
		(sum, item) => sum + (item.audioSizeBytes || getProbedSize(item.audioUrl) || 0),
		0
	);
}

export function isDownloadInVolume(
	download: VolumeDownloadRecord,
	volumeId: string | undefined,
	chapterIds: ReadonlySet<string>
): boolean {
	return (
		download.volumeId === volumeId || chapterIds.has(download.baseChapterId ?? download.chapterId)
	);
}

export function downloadsForVersion(
	downloads: ReadonlyArray<VolumeDownloadRecord>,
	volumeId: string | undefined,
	chapterIds: ReadonlySet<string>,
	versionId: string
): VolumeDownloadRecord[] {
	return downloads.filter(
		(download) =>
			isDownloadInVolume(download, volumeId, chapterIds) &&
			(download.versionId ?? 'default') === versionId
	);
}

export function hasDownloadedInVolume(
	downloads: ReadonlyArray<VolumeDownloadRecord>,
	volumeId: string | undefined,
	chapterIds: ReadonlySet<string>
): boolean {
	return downloads.some(
		(download) =>
			isDownloadInVolume(download, volumeId, chapterIds) && download.status === 'downloaded'
	);
}

export function versionChapterTotal(
	versionId: string,
	chaptersCount: number,
	chapterVersions: ReadonlyArray<{ versionId: string }>
): number {
	if (versionId === 'default') return chaptersCount;
	return chapterVersions.filter((item) => item.versionId === versionId).length;
}

export function volumeDownloadAction(
	isFullyDownloaded: boolean,
	versionCount: number
): VolumeDownloadAction {
	if (isFullyDownloaded) return versionCount <= 1 ? 'delete' : 'manage';
	return 'download';
}

export function volumeDownloadActionLabel(action: VolumeDownloadAction, sizeBytes: number): string {
	if (action === 'delete') {
		return sizeBytes > 0
			? strings.volume.deleteVolumeWithSize(formatBytes(sizeBytes))
			: strings.volume.deleteDownloadedVolume;
	}
	if (action === 'manage') return strings.volume.manageDownloadsBtn;
	return sizeBytes > 0
		? strings.volume.downloadVolumeWithSize(formatBytes(sizeBytes))
		: strings.volume.downloadAllVolumeBtn;
}
