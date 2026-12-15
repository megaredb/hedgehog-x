<script lang="ts">
	import { pageTitle } from '$lib/constants/brand';
	import type { PageData } from './$types';
	import { resolve } from '$app/paths';
	import { BookOpen, Layers } from '@lucide/svelte';
	import AdSlot from '$lib/components/ads/AdSlot.svelte';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import { resolveMediaUrl } from '$lib/utils/mirror';
	import { strings } from '$lib/constants/strings';
	import { pluralRu } from '$lib/utils/plural';

	let { data }: { data: PageData } = $props();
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

<div class="layout-content mx-auto max-w-6xl px-4 py-8">
	<div class="mb-8">
		<h1 class="text-3xl font-bold tracking-tight">{strings.nav.catalog}</h1>
	</div>

	{#if data.books.length === 0}
		<div class="rounded-xl border border-dashed border-border p-10 text-center">
			<h2 class="text-lg font-semibold">{strings.books.catalogEmptyTitle}</h2>
			<p class="mt-2 text-sm text-muted-foreground">
				{strings.books.catalogEmptyDescription}
			</p>
		</div>
	{:else}
		<div class="mb-6">
			<AdSlot placement="catalog_top" />
		</div>
		<div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
			{#each data.books as book, i (book.id)}
				<a
					href={resolve(`/books/${encodeURIComponent(book.id)}` as '/')}
					class="group overflow-hidden rounded-2xl border border-border/60 bg-card/50 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
				>
					<div class="relative aspect-[16/9] overflow-hidden bg-muted">
						{#if book.coverUrl}
							<BlurhashImage
								src={book.coverUrl}
								blurhash={book.blurhash}
								alt={book.title}
								width={640}
								height={360}
								class="absolute inset-0"
								imgClass="transition-transform duration-300 group-hover:scale-[1.02]"
								loading={i < 2 ? 'eager' : 'lazy'}
								fetchpriority={i === 0 ? 'high' : 'auto'}
							/>
						{:else}
							<div class="flex h-full items-center justify-center text-muted-foreground">
								<BookOpen class="h-10 w-10" />
							</div>
						{/if}
					</div>
					<div class="space-y-2 p-5">
						<h2 class="line-clamp-1 text-lg font-semibold">{book.title}</h2>
						<p class="line-clamp-2 min-h-10 text-sm text-muted-foreground">
							{book.description || strings.books.bookFallbackDescription}
						</p>
						<div class="flex items-center gap-4 text-xs text-muted-foreground">
							<span class="inline-flex items-center gap-1">
								<Layers class="h-3.5 w-3.5" />
								{book.volumeCount}
								{pluralRu(book.volumeCount, ...strings.books.volumeForms)}
							</span>
							<span
								>{book.chapterCount}
								{pluralRu(book.chapterCount, ...strings.books.chapterForms)}</span
							>
						</div>
					</div>
				</a>
			{/each}
		</div>
	{/if}
</div>
