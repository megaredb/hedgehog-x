<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';

	let { volumeTitle }: { volumeTitle: string } = $props();
</script>

<div class="rounded-lg border border-border/60 bg-muted/20 p-3">
	<p class="text-[11px] text-muted-foreground">{adminStrings.driveImportTarget}</p>
	<p class="text-sm font-medium">{volumeTitle}</p>
	<p class="mt-1 text-[11px] text-muted-foreground">
		{adminStrings.driveImportOverwriteNote}
	</p>
</div>
