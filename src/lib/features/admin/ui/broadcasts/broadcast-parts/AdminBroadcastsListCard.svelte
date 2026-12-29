<script lang="ts">
	import type { Snippet } from 'svelte';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { Radio } from '@lucide/svelte';
	import AdminBroadcastCard from './AdminBroadcastCard.svelte';
	import type { BroadcastFilter, BroadcastListRow } from './admin-broadcasts';

	let {
		broadcasts,
		viewMode = 'list',
		searchQuery,
		activeFilter,
		paginationBar,
		onEdit,
		onDelete
	}: {
		broadcasts: BroadcastListRow[];
		viewMode?: 'grid' | 'list';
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

<div class={viewMode === 'grid' ? 'grid gap-3 lg:grid-cols-2' : 'space-y-2.5'}>
	{#if broadcasts.length === 0}
		<div class="p-8 text-center">
			<Radio class="mx-auto h-8 w-8 text-muted-foreground/50" />
			<p class="mt-2 text-sm text-muted-foreground">{emptyMessage}</p>
		</div>
	{:else}
		{#each broadcasts as row (row.id)}
			<AdminBroadcastCard {row} {viewMode} {onEdit} {onDelete} />
		{/each}
	{/if}
	{@render paginationBar?.()}
</div>
