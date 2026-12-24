<script lang="ts">
	import type { Snippet } from 'svelte';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Radio } from '@lucide/svelte';
	import AdminBroadcastCard from './AdminBroadcastCard.svelte';
	import type { BroadcastFilter, BroadcastListRow } from './admin-broadcasts';

	let {
		broadcasts,
		searchQuery,
		activeFilter,
		paginationBar,
		onEdit,
		onDelete
	}: {
		broadcasts: BroadcastListRow[];
		searchQuery: string;
		activeFilter: BroadcastFilter;
		/** Optional footer slot; the page container wires the real pagination bar. */
		paginationBar?: Snippet;
		onEdit: (row: BroadcastListRow) => void;
		onDelete: (row: BroadcastListRow) => void;
	} = $props();

	const emptyMessage = $derived(
		searchQuery
			? strings.broadcasts.listSearchEmptyTitle
			: activeFilter === 'all'
				? adminStrings.broadcastsEmptyAll
				: adminStrings.broadcastsEmptyFiltered
	);
</script>

<Card class="border-border/60">
	<CardHeader class="flex flex-row items-start justify-between gap-3 pb-3">
		<div>
			<CardTitle class="text-base">{adminStrings.broadcastsTitle}</CardTitle>
			<CardDescription>{adminStrings.broadcastsListDesc}</CardDescription>
		</div>
		<Badge variant="outline">{broadcasts.length}</Badge>
	</CardHeader>
	<CardContent class="space-y-3">
		{#if broadcasts.length === 0}
			<div class="rounded-xl border border-dashed p-8 text-center">
				<Radio class="mx-auto h-8 w-8 text-muted-foreground/50" />
				<p class="mt-2 text-sm text-muted-foreground">{emptyMessage}</p>
			</div>
		{:else}
			{#each broadcasts as row (row.id)}
				<AdminBroadcastCard {row} {onEdit} {onDelete} />
			{/each}
		{/if}
		{@render paginationBar?.()}
	</CardContent>
</Card>
