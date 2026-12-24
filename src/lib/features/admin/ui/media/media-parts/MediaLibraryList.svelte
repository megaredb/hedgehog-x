<script lang="ts">
	import type { MediaLibraryFile } from '$lib/shared/types';
	import MediaLibraryListRow from './MediaLibraryListRow.svelte';

	interface Props {
		files: MediaLibraryFile[];
		selectedFilesMap: Record<string, MediaLibraryFile>;
		multiple: boolean;
		mode: 'pick' | 'manage';
		isFullAdmin: boolean;
		onopen: (file: MediaLibraryFile) => void;
		onedit: (file: MediaLibraryFile, event?: MouseEvent) => void;
		ondelete: (file: MediaLibraryFile, event?: MouseEvent) => void;
	}

	let { files, selectedFilesMap, multiple, mode, isFullAdmin, onopen, onedit, ondelete }: Props =
		$props();
</script>

<ul class="divide-y divide-border/40">
	{#each files as file (file.key)}
		<MediaLibraryListRow
			{file}
			isSelected={Boolean(selectedFilesMap[file.key])}
			{multiple}
			{mode}
			{isFullAdmin}
			{onopen}
			{onedit}
			{ondelete}
		/>
	{/each}
</ul>
