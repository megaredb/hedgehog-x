// Public API of the share modal parts.
export { default as ShareVolumeCard } from './ShareVolumeCard.svelte';
export { default as ShareScopeSwitch } from './ShareScopeSwitch.svelte';
export { default as ShareChapterSelect } from './ShareChapterSelect.svelte';
export { default as ShareTimestampControls } from './ShareTimestampControls.svelte';
export { default as ShareDirectLink } from './ShareDirectLink.svelte';
export { default as ShareTextPreview } from './ShareTextPreview.svelte';
export { default as ShareFooter } from './ShareFooter.svelte';
export {
	normalizeShareSeconds,
	parseShareTimeInput,
	resolveShareChapter,
	resolveShareChapterId,
	resolveShareIncludeTimestamp,
	resolveShareScope,
	type ShareChapterLike,
	type ShareScope,
	type ShareVolumeLike
} from './shareModal';
