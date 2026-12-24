<script lang="ts">
	import AdSlot from '$lib/features/ads/ui/AdSlot.svelte';
	import { strings } from '$lib/shared/constants';
	import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '$lib/shared/ui/empty';
	import BooksCatalogGrid from './BooksCatalogGrid.svelte';
	import type { BooksCatalogItem } from './books-page';

	interface Props {
		books: readonly BooksCatalogItem[];
	}

	let { books }: Props = $props();
</script>

<div class="layout-content py-8">
	<div class="mb-8">
		<h1 class="type-page-title">{strings.nav.catalog}</h1>
	</div>

	{#if books.length === 0}
		<Empty class="rounded-xl border border-dashed border-border p-10">
			<EmptyHeader>
				<EmptyTitle class="font-semibold">{strings.books.catalogEmptyTitle}</EmptyTitle>
				<EmptyDescription>{strings.books.catalogEmptyDescription}</EmptyDescription>
			</EmptyHeader>
		</Empty>
	{:else}
		<div class="mb-6">
			<AdSlot placement="catalog_top" />
		</div>
		<BooksCatalogGrid {books} />
	{/if}
</div>
