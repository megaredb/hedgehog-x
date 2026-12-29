<script lang="ts">
	import type { OfflineVolume } from '$lib/features/offline-db';
	import { Badge } from '$lib/shared/ui/badge';
	import { strings } from '$lib/shared/constants';

	interface Props {
		volume: OfflineVolume | undefined;
		positionLabel?: string;
	}

	let { volume, positionLabel = '' }: Props = $props();
</script>

<div class="mb-2 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
	{#if positionLabel}
		<Badge variant="outline" class="text-xs font-medium text-muted-foreground">
			{positionLabel}
		</Badge>
	{/if}
	{#if volume?.badgeLabel}
		<Badge variant="outline" class="text-xs font-semibold">
			{volume.badgeLabel}
		</Badge>
	{/if}
	{#if volume?.status === 'completed'}
		<Badge
			variant="secondary"
			class="border-success-500/30 bg-success-500/15 text-xs text-success-700 dark:border-success-500/20 dark:bg-success-500/10 dark:text-success-300"
		>
			{strings.volume.statusFinished}
		</Badge>
	{:else}
		<Badge
			variant="secondary"
			class="border-warning-500/30 bg-warning-500/15 text-xs text-warning-800 dark:border-warning-500/20 dark:bg-warning-500/10 dark:text-warning-300"
		>
			{strings.volume.statusOngoing}
		</Badge>
	{/if}
</div>

<h1 class="type-page-title text-foreground">
	{volume?.title || strings.common.loading}
</h1>

{#if volume?.description}
	<p class="mt-3 max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
		{volume.description}
	</p>
{/if}
