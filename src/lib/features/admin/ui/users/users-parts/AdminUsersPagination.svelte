<script lang="ts">
	import { PaginationBar } from '$lib/shared/ui/pagination';
	import type { AdminUsersPageData } from '$lib/server/admin-users-page';

	let {
		pagination,
		onPageChange
	}: {
		pagination: AdminUsersPageData['pagination'];
		onPageChange: (page: number) => void;
	} = $props();
</script>

{#if pagination.totalItems > pagination.pageSize}
	<PaginationBar
		totalItems={pagination.totalItems}
		page={pagination.currentPage}
		pageSize={pagination.pageSize}
		{onPageChange}
	/>
{/if}
