<script lang="ts">
	import { FileAudio } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		total: number;
		disabled: boolean;
		onSelectNew: () => void;
		onClear: () => void;
	}

	let { total, disabled, onSelectNew, onClear }: Props = $props();
</script>

<div class="flex flex-wrap items-center gap-2">
	<p class="flex items-center gap-1.5 text-xs font-semibold">
		<FileAudio class="h-4 w-4 text-primary" />
		{adminStrings.driveImportFiles}
		<span class="font-mono text-[10px] text-muted-foreground">{total}</span>
	</p>
	<Button type="button" size="xs" variant="outline" {disabled} onclick={onSelectNew}>
		{adminStrings.driveImportSelectNew}
	</Button>
	<Button type="button" size="xs" variant="ghost" {disabled} onclick={onClear}>
		{adminStrings.driveImportClearSelection}
	</Button>
</div>
