<script lang="ts">
	import { Badge } from '$lib/shared/ui/badge';
	import { strings } from '$lib/shared/constants';

	interface Props {
		partIndex: number;
		isAvailable: boolean;
		isPlayable: boolean;
	}
	let { partIndex, isAvailable, isPlayable }: Props = $props();
</script>

{#if partIndex > 0}
	<Badge
		class="ml-2 h-auto rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
	>
		{strings.volume.partLabel(partIndex)}
	</Badge>
{/if}
{#if !isAvailable}
	<Badge
		variant="secondary"
		class="ml-2 h-auto rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
	>
		{strings.volume.noNewVoiceover}
	</Badge>
{:else if !isPlayable}
	<Badge
		variant="secondary"
		class="ml-2 h-auto rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
	>
		{strings.volume.notDownloadedBadge}
	</Badge>
{/if}
