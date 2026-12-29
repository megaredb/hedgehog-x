<script lang="ts">
	import type { Component } from 'svelte';
	import { Clock } from '@lucide/svelte';
	import { cn } from '$lib/shared/lib/cn';
	import { formatStatNumber } from '$lib/shared/lib/utils';
	import { Badge } from '$lib/shared/ui/badge';

	interface Metric {
		label: string;
		value: number;
		icon: Component;
		tone: string;
	}

	let {
		metrics,
		durationLabel = null,
		statusLabel = null,
		class: className = ''
	}: {
		metrics: readonly Metric[];
		durationLabel?: string | null;
		statusLabel?: string | null;
		class?: string;
	} = $props();
</script>

<div class={cn('flex flex-wrap gap-2 text-xs', className)}>
	{#each metrics as metric (metric.label)}
		{@const Icon = metric.icon}
		<Badge
			variant="secondary"
			class="h-auto gap-1.5 rounded-full bg-muted/70 px-2.5 py-1.5 font-medium text-foreground [&>svg]:size-3.5!"
		>
			<Icon class="h-3.5 w-3.5 {metric.tone}" />
			{metric.label}: {formatStatNumber(metric.value)}
		</Badge>
	{/each}
	{#if durationLabel}
		<Badge
			variant="secondary"
			class="h-auto gap-1.5 rounded-full bg-muted/70 px-2.5 py-1.5 font-medium text-foreground [&>svg]:size-3.5!"
		>
			<Clock class="h-3.5 w-3.5 text-info-400" />
			Длительность: {durationLabel}
		</Badge>
	{/if}
	{#if statusLabel}
		<Badge
			variant="outline"
			class="h-auto rounded-full border-border/70 px-2.5 py-1.5 font-medium text-muted-foreground"
		>
			{statusLabel}
		</Badge>
	{/if}
</div>
