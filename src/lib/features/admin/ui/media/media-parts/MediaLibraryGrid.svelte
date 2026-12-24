<script lang="ts">
	import type { MediaLibraryFile } from '$lib/shared/types';
	import MediaLibraryCard from './MediaLibraryCard.svelte';

	interface Props {
		files: MediaLibraryFile[];
		selectedFilesMap: Record<string, MediaLibraryFile>;
		multiple: boolean;
		mode: 'pick' | 'manage';
		isFullAdmin: boolean;
		deleteAllowed: boolean;
		onopen: (file: MediaLibraryFile) => void;
		onedit: (file: MediaLibraryFile, event?: MouseEvent) => void;
		ondelete: (file: MediaLibraryFile, event?: MouseEvent) => void;
	}

	let {
		files,
		selectedFilesMap,
		multiple,
		mode,
		isFullAdmin,
		deleteAllowed,
		onopen,
		onedit,
		ondelete
	}: Props = $props();
</script>

<div class="columns-2 gap-3 sm:columns-3 lg:columns-4">
	{#each files as file (file.key)}
		<MediaLibraryCard
			{file}
			isSelected={Boolean(selectedFilesMap[file.key])}
			{multiple}
			{mode}
			{isFullAdmin}
			{deleteAllowed}
			{onopen}
			{onedit}
			{ondelete}
		/>
	{/each}
</div>
