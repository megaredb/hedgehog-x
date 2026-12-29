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
			<span
				class="inline-grid h-7 min-w-7 place-items-center rounded-full bg-muted px-2 text-[11px] font-bold text-muted-foreground"
				>{broadcasts.length}</span
			>
		</div>
	{:else}
		<div class="flex flex-wrap items-end justify-between gap-2">
			<div>
				<h2 class="text-[1.75rem] leading-[1.1] font-extrabold tracking-[-0.035em]">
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

	<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
		{#each broadcasts as broadcast (broadcast.id)}
			<BroadcastCard {broadcast} {tone} {showOwnerActions} />
		{/each}
	</div>
</section>
