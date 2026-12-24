// Public API of the volume page parts slice. Import from here rather than deep files.
export { default as VolumePageNav } from './VolumePageNav.svelte';
export { default as VolumeDiscussionPanel } from './VolumeDiscussionPanel.svelte';
export { default as BookVolumesHeader } from './BookVolumesHeader.svelte';
export { default as BookVolumesGrid } from './BookVolumesGrid.svelte';
export { default as BookVolumeCard } from './BookVolumeCard.svelte';
export { default as BookVolumeHoverCard } from './BookVolumeHoverCard.svelte';
export { default as BooksCatalogSection } from './BooksCatalogSection.svelte';
export { default as BooksCatalogGrid } from './BooksCatalogGrid.svelte';
export {
	VOLUME_TABS,
	resolveVolumeTab,
	buildVolumeVersionOptions,
	resolveVolumeChapters,
	filterVisibleVolumes,
	findNextVolume,
	findLatestTelegramChapter,
	pickVolumeVersion,
	volumePageUrl,
	resolveVolumeOgAudioUrl,
	isDiscussionNearBottom,
	DISCUSSION_STICK_THRESHOLD,
	type VolumeTab,
	type VolumeVersionOption,
	type VolumeAudioVersion,
	type VolumeChapterVersion
} from './volume-page';
export {
	BOOK_VIEW_STORAGE_KEY,
	BOOK_SORT_STORAGE_KEY,
	isBookVolumesView,
	isBookVolumesSort,
	bookVolumesSortLabel,
	resolveBookVolumes,
	sortBookVolumes,
	volumeDurationLabel,
	VOLUME_STATUS_LABELS,
	volumeStatusLabel,
	computeVolumePopupPlacement,
	isVolumePopupPointer,
	type BookVolumesView,
	type BookVolumesSort,
	type VolumeStats,
	type VolumePopupPlacement
} from './book-page';
export type { BooksCatalogItem, BooksCatalogData } from './books-page';
