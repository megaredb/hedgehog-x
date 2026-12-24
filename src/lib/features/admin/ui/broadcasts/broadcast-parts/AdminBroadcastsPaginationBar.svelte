<script lang="ts">
	import { PaginationBar } from '$lib/shared/ui/pagination';
	import type { BroadcastPagination } from './admin-broadcasts';

	let {
		pagination,
		onPageChange
	}: { pagination: BroadcastPagination; onPageChange: (page: number) => void } = $props();
</script>

{#if pagination.total > pagination.pageSize}
	<PaginationBar
		totalItems={pagination.total}
		page={pagination.page}
		pageSize={pagination.pageSize}
		{onPageChange}
	/>
{/if}
