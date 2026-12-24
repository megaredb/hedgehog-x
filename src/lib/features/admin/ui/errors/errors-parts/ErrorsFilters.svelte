<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import {
		ERROR_SOURCE_TABS,
		ERROR_STATUS_TABS,
		type ErrorSourceFilter,
		type ErrorStatusFilter
	} from './errors-view';

	let {
		status,
		source,
		onStatusChange,
		onSourceChange
	}: {
		status: ErrorStatusFilter;
		source: ErrorSourceFilter;
		onStatusChange: (value: ErrorStatusFilter) => void;
		onSourceChange: (value: ErrorSourceFilter) => void;
	} = $props();

	const activeStatusClass = 'bg-foreground text-background';
	const activeSourceClass = 'bg-primary text-primary-foreground';
	const idleClass = 'text-muted-foreground hover:bg-muted hover:text-foreground';
</script>

<Card class="border-border/60">
	<CardContent class="flex flex-wrap items-center justify-between gap-3 py-3">
		<div class="flex flex-wrap items-center gap-1.5">
			<span class="mr-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
				>{adminStrings.statusFilterLabel}</span
			>
			{#each ERROR_STATUS_TABS as tab (tab.value)}
				<button
					type="button"
					class="rounded-md px-2.5 py-1 text-xs font-medium transition {status === tab.value
						? activeStatusClass
						: idleClass}"
					onclick={() => onStatusChange(tab.value)}
				>
					{tab.label}
				</button>
			{/each}
		</div>

		<div class="flex flex-wrap items-center gap-1.5">
			<span class="mr-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
				>{adminStrings.sourceFilterLabel}</span
			>
			{#each ERROR_SOURCE_TABS as tab (tab.value)}
				<button
					type="button"
					class="rounded-md px-2.5 py-1 text-xs font-medium transition {source === tab.value
						? activeSourceClass
						: idleClass}"
					onclick={() => onSourceChange(tab.value)}
				>
					{tab.label}
				</button>
			{/each}
		</div>
	</CardContent>
</Card>
