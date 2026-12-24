<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Trash2 } from '@lucide/svelte';
	import type { ErrorCounts } from './errors-view';

	let {
		isFullAdmin,
		counts,
		onClearResolved,
		onClearAll
	}: {
		isFullAdmin: boolean;
		counts: ErrorCounts;
		onClearResolved: () => void;
		onClearAll: () => void;
	} = $props();
</script>

<header class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
	<div>
		<h1 class="text-2xl font-bold tracking-tight">{adminStrings.errorsTitle}</h1>
		<p class="mt-1 text-sm text-muted-foreground">
			{adminStrings.errorsSubtitle}
		</p>
	</div>
	{#if isFullAdmin}
		<div class="flex flex-wrap gap-2">
			{#if counts.resolved > 0}
				<Button type="button" variant="outline" size="sm" onclick={onClearResolved}>
					{adminStrings.deleteResolvedBtn(counts.resolved)}
				</Button>
			{/if}
			<Button
				type="button"
				variant="destructive"
				size="sm"
				disabled={counts.open + counts.resolved === 0}
				onclick={onClearAll}
			>
				<Trash2 class="mr-1.5 h-3.5 w-3.5" />
				{adminStrings.clearAllBtn}
			</Button>
		</div>
	{/if}
</header>
