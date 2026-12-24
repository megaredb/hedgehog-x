<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { broadcastViewerNames, type BroadcastListRow } from './admin-broadcasts';

	let { row }: { row: BroadcastListRow } = $props();
</script>

{#if row.kind === 'live' && row.people.length > 0}
	<div class="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
		<span>{adminStrings.broadcastsPeopleNowPrefix}</span>
		{#each row.people as person (person.id)}
			<span class="rounded-full bg-success-500/10 px-2 py-0.5 font-medium text-success-600">
				{person.name}
			</span>
		{/each}
	</div>
{/if}
{#if row.viewers.length > 0}
	<details class="text-[10px] text-muted-foreground">
		<summary class="cursor-pointer font-medium" title={broadcastViewerNames(row.viewers)}>
			{adminStrings.broadcastsWatchedPrefix}{row.uniqueViewers}
		</summary>
		<div class="mt-1.5 flex max-h-24 flex-wrap gap-1 overflow-y-auto overscroll-contain">
			{#each row.viewers as viewer (viewer.id)}
				<span class="rounded-full bg-muted px-2 py-0.5">{viewer.name}</span>
			{/each}
		</div>
	</details>
{/if}
