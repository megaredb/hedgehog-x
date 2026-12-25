<script lang="ts">
	import { AdSlot } from '$lib/widgets/ad-banner';
	import { strings } from '$lib/shared/constants';
	import { pluralRu } from '$lib/shared/lib/utils';
	import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '$lib/shared/ui/empty';
	import BooksCatalogGrid from './BooksCatalogGrid.svelte';
	import type { BooksCatalogItem } from './books-page';

	interface Props {
		books: readonly BooksCatalogItem[];
	}

	let { books }: Props = $props();
	const totalVolumes = $derived(books.reduce((sum, book) => sum + book.volumeCount, 0));
	const totalChapters = $derived(books.reduce((sum, book) => sum + book.chapterCount, 0));
</script>

<div class="layout-content py-8">
	<div class="mb-6">
		<h1 class="type-page-title">{strings.nav.catalog}</h1>
		{#if books.length > 0}
			<p class="mt-2 text-sm text-muted-foreground">
				{books.length}
				{pluralRu(books.length, ...strings.books.bookForms)} · {totalVolumes}
				{pluralRu(totalVolumes, ...strings.books.volumeForms)} · {totalChapters}
				{pluralRu(totalChapters, ...strings.books.chapterForms)}
			</p>
		{/if}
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
