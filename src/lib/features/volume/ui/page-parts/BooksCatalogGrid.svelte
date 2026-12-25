<script lang="ts">
	import { ArrowUpRight, BookOpen, Layers } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { strings } from '$lib/shared/constants';
	import { pluralRu } from '$lib/shared/lib/utils';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import type { BooksCatalogItem } from './books-page';

	interface Props {
		books: readonly BooksCatalogItem[];
	}

	let { books }: Props = $props();
</script>

<div class="grid gap-5 sm:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]">
	{#each books as book, index (book.id)}
		<a
			href={resolve(('/books/' + encodeURIComponent(book.id)) as '/')}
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
						loading={index < 2 ? 'eager' : 'lazy'}
						fetchpriority={index === 0 ? 'high' : 'auto'}
					/>
				{:else}
					<div class="flex h-full items-center justify-center text-muted-foreground">
						<BookOpen class="h-10 w-10" />
					</div>
				{/if}
				<span
					aria-hidden="true"
					class="pointer-events-none absolute top-3 left-3 rounded-full bg-background/80 px-2.5 py-1 text-[10px] font-bold text-foreground tabular-nums shadow-sm backdrop-blur-md"
				>
					{String(index + 1).padStart(2, '0')}
				</span>
			</div>
			<div class="flex h-full flex-col space-y-2 p-5">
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
					<span
						class="ml-auto inline-flex items-center gap-1 font-medium text-foreground/75 transition group-hover:text-primary"
					>
						{strings.books.catalogOpenBook}
						<ArrowUpRight
							class="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
						/>
					</span>
				</div>
			</div>
		</a>
	{/each}
</div>
