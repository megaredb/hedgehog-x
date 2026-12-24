<script lang="ts">
	import { Headphones, UserCheck, Users } from '@lucide/svelte';
	import type { PresenceSummary } from '$lib/shared/lib/presence';
	import { onlineMetrics } from './online-presence';

	let { summary }: { summary: PresenceSummary } = $props();

	const metrics = $derived(onlineMetrics(summary));
</script>

<dl
	class="grid w-full grid-cols-1 gap-x-4 gap-y-2 min-[360px]:grid-cols-2 sm:w-auto sm:grid-cols-3 sm:gap-8"
>
	{#each metrics as metric (metric.key)}
		<div class="min-w-0">
			<dt class="flex min-w-0 items-center gap-1 text-xs font-medium text-muted-foreground">
				{#if metric.key === 'total'}
					<Users class="h-3 w-3 shrink-0" />
				{:else if metric.key === 'registered'}
					<UserCheck class="h-3 w-3 shrink-0" />
				{:else}
					<Headphones class="h-3 w-3 shrink-0" />
				{/if}
				<span class="min-w-0 leading-4 break-words">{metric.label}</span>
			</dt>
			<dd class="mt-0.5 text-xl font-bold tracking-tight tabular-nums">{metric.value}</dd>
		</div>
	{/each}
</dl>
