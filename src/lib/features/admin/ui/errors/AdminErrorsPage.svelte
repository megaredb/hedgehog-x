<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { AdminErrorsPageData } from '$lib/server/admin-errors-page';
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import { Trash2 } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { PageHeader } from '$lib/shared/ui/page-header';
	import { buildPaginationHref } from '$lib/shared/ui/pagination';
	import {
		ErrorLogsListCard,
		ErrorsClearConfirm,
		ErrorsCountCards,
		ErrorsFilters,
		buildErrorsQuery,
		errorsSourcePatch,
		errorsStatusPatch,
		resolveErrorsFilters,
		type ErrorClearAction,
		type ErrorSourceFilter,
		type ErrorStatusFilter
	} from './errors-parts';

	let { data }: { data: AdminErrorsPageData & { isFullAdmin: boolean } } = $props();

	let confirmAction = $state<ErrorClearAction | null>(null);

	const filters = $derived(resolveErrorsFilters(data.filters));

	function updateQuery(patch: Record<string, string | null>) {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved route with query string
		void goto(resolve('/admin/errors') + buildErrorsQuery(window.location.search, patch), {
			noScroll: true,
			keepFocus: true
		});
	}

	function setStatus(status: ErrorStatusFilter) {
		updateQuery(errorsStatusPatch(status));
	}

	function setSource(source: ErrorSourceFilter) {
		updateQuery(errorsSourcePatch(source));
	}

	function goToPage(nextPage: number) {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved route with pagination query
		void goto(buildPaginationHref(resolve('/admin/errors'), window.location.href, nextPage), {
			noScroll: true,
			keepFocus: true
		});
	}
</script>

<svelte:head><title>{adminTitle(adminStrings.navErrors)}</title></svelte:head>

<div class="space-y-6">
	<PageHeader title={adminStrings.errorsTitle}>
		{#if data.isFullAdmin}
			{#if data.counts.resolved > 0}
				<Button
					type="button"
					variant="outline"
					size="sm"
					onclick={() => (confirmAction = 'clearResolved')}
				>
					{adminStrings.deleteResolvedBtn(data.counts.resolved)}
				</Button>
			{/if}
			<Button
				type="button"
				variant="destructive"
				size="sm"
				disabled={data.counts.open + data.counts.resolved === 0}
				onclick={() => (confirmAction = 'clearAll')}
			>
				<Trash2 class="mr-1.5 h-3.5 w-3.5" />
				{adminStrings.clearAllBtn}
			</Button>
		{/if}
	</PageHeader>
	<ErrorsCountCards counts={data.counts} />
	<ErrorsFilters
		status={filters.status}
		source={filters.source}
		onStatusChange={setStatus}
		onSourceChange={setSource}
	/>
	<ErrorLogsListCard
		logs={data.logs}
		totalItems={data.totalItems}
		currentPage={data.currentPage}
		pageSize={data.pageSize}
		onPageChange={goToPage}
	/>
</div>

<ErrorsClearConfirm bind:confirmAction />
