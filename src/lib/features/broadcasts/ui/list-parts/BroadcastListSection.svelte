<script lang="ts">
	import { Badge } from '$lib/shared/ui/badge';
	import BroadcastCard from '../BroadcastCard.svelte';
	import type { BroadcastCardTone } from '../BroadcastCard.svelte';
	import type { BroadcastCardData } from './broadcast-card-types';

	interface Props {
		tone: BroadcastCardTone;
		title: string;
		description?: string;
		broadcasts: BroadcastCardData[];
		/** Owner-only start/edit/end/delete actions for the mine scope. */
		showOwnerActions?: boolean;
	}

	let { tone, title, description, broadcasts, showOwnerActions = false }: Props = $props();
</script>

<section class="space-y-4">
	{#if tone === 'live'}
		<div class="flex flex-wrap items-center gap-2">
			<span class="h-2 w-2 animate-pulse rounded-full bg-red-500"></span>
			<h2 class="text-sm font-bold tracking-wide uppercase">
				{title}
			</h2>
			<Badge variant="outline">{broadcasts.length}</Badge>
		</div>
	{:else}
		<div class="flex flex-wrap items-end justify-between gap-2">
			<div>
				<h2 class="type-section-title">
					{title}
				</h2>
				{#if description}
					<p class="mt-1 text-xs text-muted-foreground">
						{description}
					</p>
				{/if}
			</div>
			<Badge variant="outline">{broadcasts.length}</Badge>
		</div>
	{/if}

	<div class="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-3">
		{#each broadcasts as broadcast (broadcast.id)}
			<BroadcastCard {broadcast} {tone} {showOwnerActions} />
		{/each}
	</div>
</section>
