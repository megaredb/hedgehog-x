<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { AdminErrorsPageData } from '$lib/server/admin-errors-page';
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import { buildPaginationHref } from '$lib/shared/ui/pagination';
	import {
		ErrorLogsListCard,
		ErrorsClearConfirm,
		ErrorsCountCards,
		ErrorsFilters,
		ErrorsPageHeader,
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
	<ErrorsPageHeader
		isFullAdmin={data.isFullAdmin}
		counts={data.counts}
		onClearResolved={() => (confirmAction = 'clearResolved')}
		onClearAll={() => (confirmAction = 'clearAll')}
	/>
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
