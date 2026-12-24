// Public API of the volume header parts. Import from here rather than deep files.
export { default as VolumeHeaderBackdrop } from './VolumeHeaderBackdrop.svelte';
export { default as VolumeHeaderCover } from './VolumeHeaderCover.svelte';
export { default as VolumeHeaderSummary } from './VolumeHeaderSummary.svelte';
export { default as VolumeHeaderStats } from './VolumeHeaderStats.svelte';
export { default as VolumeHeaderActions } from './VolumeHeaderActions.svelte';
export { default as VolumeDownloadsModal } from './VolumeDownloadsModal.svelte';
export { default as VolumeCompletionNextCard } from './VolumeCompletionNextCard.svelte';
export { default as VolumeCompletionStatusCard } from './VolumeCompletionStatusCard.svelte';
export {
	buildAvailableVersions,
	computeListenedStats,
	downloadsForVersion,
	formatCompactStat,
	formatLikeForms,
	formatLikeStat,
	formatListenTimeStat,
	formatOverallListenTime,
	formatTotalDuration,
	hasDownloadedInVolume,
	isDownloadInVolume,
	totalChapterDuration,
	versionChapterTotal,
	versionSizeBytes,
	volumeDownloadAction,
	volumeDownloadActionLabel,
	type AudioSizeSource,
	type ListenedStats,
	type VolumeChapterVersion,
	type VolumeDownloadAction,
	type VolumeDownloadRecord,
	type VolumeProgressRecord,
	type VolumeVersionOption
} from './volumeHeaderModel';
export {
	volumeCompletionCopy,
	volumeCompletionStatusCopy,
	type VolumeCompletionCopy,
	type VolumeCompletionSource,
	type VolumeCompletionStatus,
	type VolumeCompletionStatusCopy
} from './volumeCompletionModel';
