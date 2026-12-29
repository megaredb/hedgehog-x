<script lang="ts">
	import { pageTitle, strings } from '$lib/shared/constants';
	import type { BooksPageData } from '$lib/server/books-page';
	import { resolveMediaUrl } from '$lib/shared/lib/utils';
	import { BooksCatalogSection } from './page-parts';

	let { data }: { data: BooksPageData } = $props();
</script>

<svelte:head>
	<title>{pageTitle(strings.books.catalogTitle)}</title>
	<meta name="description" content={strings.books.catalogMetaDescription} />
	{#if data.books[0]?.coverUrl}
		<link
			rel="preload"
			as="image"
			href={resolveMediaUrl(data.books[0].coverUrl)}
			fetchpriority="high"
		/>
	{/if}
</svelte:head>

<BooksCatalogSection books={data.books} />
