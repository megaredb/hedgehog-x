<script lang="ts">
	import { ChevronRight, Folder } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { adminStrings } from '$lib/shared/constants';
	import { isOldDriveVersionFolder, type DriveFolderEntryView } from './drive-import';

	interface Props {
		folders: DriveFolderEntryView[];
		disabled: boolean;
		onOpen: (folder: DriveFolderEntryView) => void;
	}

	let { folders, disabled, onOpen }: Props = $props();
</script>

<div class="space-y-1.5">
	<p class="text-xs font-semibold">{adminStrings.driveImportSubfolders}</p>
	<div class="grid gap-1.5 sm:grid-cols-2">
		{#each folders as folder (folder.id)}
			<button
				type="button"
				class="flex min-w-0 items-center gap-2 rounded-md border border-border/60 bg-background px-2.5 py-2 text-left text-sm transition hover:bg-muted/60 disabled:opacity-60"
				{disabled}
				onclick={() => onOpen(folder)}
			>
				<Folder class="h-4 w-4 shrink-0 text-warning-500" />
				<span class="min-w-0 flex-1 truncate">{folder.name}</span>
				{#if isOldDriveVersionFolder(folder.name)}
					<Badge variant="outline" class="shrink-0 text-[10px]">
						{adminStrings.driveImportOldVersion}
					</Badge>
				{/if}
				<ChevronRight class="h-4 w-4 shrink-0 text-muted-foreground" />
			</button>
		{/each}
	</div>
</div>
