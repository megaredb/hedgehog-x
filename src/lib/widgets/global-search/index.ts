// Public API of the global-search widget slice.
export { default as GlobalSearchDialog } from './GlobalSearchDialog.svelte';
export { default as GlobalSearchTrigger } from './GlobalSearchTrigger.svelte';
export {
	highlightSearchParts,
	flattenSearchGroups,
	moveSearchIndex,
	clampSearchIndex
} from './model';
