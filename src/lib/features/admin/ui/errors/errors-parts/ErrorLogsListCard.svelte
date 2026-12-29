<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { PaginationBar } from '$lib/shared/ui/pagination';
	import { Bug } from '@lucide/svelte';
	import ErrorLogCard from './ErrorLogCard.svelte';
	import type { ErrorLogEntry } from './errors-view';

	let {
		logs,
		totalItems,
		currentPage,
		pageSize,
		onPageChange
	}: {
		logs: readonly ErrorLogEntry[];
		totalItems: number;
		currentPage: number;
		pageSize: number;
		onPageChange: (page: number) => void;
	} = $props();
</script>

<Card class="border-border/60">
	<CardHeader class="pb-3">
		<CardTitle class="flex items-center gap-2 text-base">
			<Bug class="h-4 w-4 text-primary" />
			{adminStrings.entriesCount(totalItems)}
		</CardTitle>
	</CardHeader>
	<CardContent class="space-y-3">
		{#if logs.length === 0}
			<div class="py-10 text-center text-sm text-muted-foreground">
				{adminStrings.noErrorsForFilters}
			</div>
		{:else}
			{#each logs as entry (entry.id)}
				<ErrorLogCard {entry} />
			{/each}
		{/if}

		{#if totalItems > pageSize}
			<PaginationBar {totalItems} page={currentPage} {pageSize} {onPageChange} />
		{/if}
	</CardContent>
</Card>
