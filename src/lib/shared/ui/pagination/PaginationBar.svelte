<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import {
		calculateTotalPages,
		clampPage,
		formatPaginationSummary,
		generatePaginationPages,
		type PaginationItem
	} from '$lib/shared/ui/pagination/pagination';
	import { ChevronLeft, ChevronRight, MoreHorizontal } from '@lucide/svelte';
	import { cn } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants/strings';

	interface Props {
		totalItems: number;
		/** Current page (1-based). Bindable for client-side pagination. */
		page?: number;
		/** @deprecated Use `page` instead. Kept for callers not migrated yet. */
		currentPage?: number;
		pageSize?: number;
		showItemCount?: boolean;
		siblingCount?: number;
		class?: string;
		onPageChange?: (page: number) => void;
	}

	let {
		totalItems = 0,
		page = $bindable(),
		currentPage = $bindable(),
		pageSize = $bindable(10),
		showItemCount = true,
		siblingCount = 1,
		class: className = '',
		onPageChange
	}: Props = $props();

	const requestedPage = $derived(page ?? currentPage ?? 1);
	const totalPages = $derived(calculateTotalPages(totalItems, pageSize));
	const clampedCurrentPage = $derived(clampPage(requestedPage, totalPages));

	// Keep the bound page synchronized if totalItems or pageSize changes
	$effect(() => {
		if (clampedCurrentPage === requestedPage) return;
		if (page !== undefined) page = clampedCurrentPage;
		if (currentPage !== undefined) currentPage = clampedCurrentPage;
	});

	const pages = $derived<PaginationItem[]>(
		generatePaginationPages(clampedCurrentPage, totalPages, siblingCount)
	);

	const summary = $derived(formatPaginationSummary(totalItems, clampedCurrentPage, pageSize));

	function goToPage(nextPage: number) {
		const target = clampPage(nextPage, totalPages);
		if (target === clampedCurrentPage) return;
		if (page !== undefined) page = target;
		if (currentPage !== undefined) currentPage = target;
		onPageChange?.(target);
	}
</script>

<nav
	aria-label={strings.ui.paginationAria}
	class={cn(
		'flex flex-col items-center justify-between gap-3 py-3 sm:flex-row sm:gap-4',
		className
	)}
>
	{#if showItemCount}
		<p class="text-xs text-muted-foreground select-none" data-testid="pagination-summary">
			{summary}
		</p>
	{:else}
		<div></div>
	{/if}

	<div
		class="flex max-w-full flex-wrap items-center justify-center gap-1 sm:flex-nowrap sm:gap-1.5"
	>
		<!-- Previous Page Button -->
		<Button
			variant="outline"
			size="sm"
			class="h-8 gap-1 px-2.5 text-xs"
			disabled={clampedCurrentPage <= 1}
			onclick={() => goToPage(clampedCurrentPage - 1)}
			aria-label={`${strings.ui.prevPageLabel}: ${strings.ui.prevPageAria}`}
		>
			<ChevronLeft class="h-4 w-4" />
			<span class="hidden sm:inline">{strings.ui.prevPageLabel}</span>
		</Button>

		<!-- Page Numbers -->
		<div class="flex items-center gap-1">
			{#each pages as pageItem, i (`${pageItem}-${i}`)}
				{#if pageItem === 'ellipsis'}
					<span
						class="flex h-8 w-8 items-center justify-center text-muted-foreground select-none"
						aria-hidden="true"
					>
						<MoreHorizontal class="h-4 w-4" />
						<span class="sr-only">{strings.ui.morePagesSr}</span>
					</span>
				{:else}
					<Button
						variant={clampedCurrentPage === pageItem ? 'default' : 'outline'}
						size="sm"
						class="h-8 min-w-8 px-2 font-mono text-xs"
						aria-current={clampedCurrentPage === pageItem ? 'page' : undefined}
						aria-label={strings.ui.pageAria(pageItem)}
						onclick={() => goToPage(pageItem)}
					>
						{pageItem}
					</Button>
				{/if}
			{/each}
		</div>

		<!-- Next Page Button -->
		<Button
			variant="outline"
			size="sm"
			class="h-8 gap-1 px-2.5 text-xs"
			disabled={clampedCurrentPage >= totalPages}
			onclick={() => goToPage(clampedCurrentPage + 1)}
			aria-label={`${strings.ui.nextPageLabel}: ${strings.ui.nextPageAria}`}
		>
			<span class="hidden sm:inline">{strings.ui.nextPageLabel}</span>
			<ChevronRight class="h-4 w-4" />
		</Button>
	</div>
</nav>
