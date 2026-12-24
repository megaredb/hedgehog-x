<script lang="ts">
	import { Empty, EmptyDescription } from '$lib/shared/ui/empty';
	import { cn } from '$lib/shared/lib/utils';
	import { adminStrings } from '$lib/shared/constants';

	let { hasFolders }: { hasFolders: boolean } = $props();
</script>

<Empty class={cn('gap-0 border border-dashed border-border/60 px-3', hasFolders ? 'py-4' : 'py-6')}>
	<EmptyDescription class="text-xs">
		{hasFolders ? adminStrings.driveImportNoAudio : adminStrings.driveImportNoEntries}
	</EmptyDescription>
</Empty>
