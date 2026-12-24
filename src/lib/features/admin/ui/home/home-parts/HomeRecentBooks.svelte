<script lang="ts">
	import { resolve } from '$app/paths';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { ArrowRight, BookOpen } from '@lucide/svelte';
	import type { AdminHomePageData } from '$lib/server/admin-home-page';

	let { recentBooks }: { recentBooks: AdminHomePageData['recentBooks'] } = $props();

	const contentHref = resolve('/admin/content');
</script>

<Card class="border-border/50">
	<CardHeader class="flex flex-row items-center justify-between pb-3">
		<div>
			<CardTitle class="text-lg">{adminStrings.recentBooksTitle}</CardTitle>
			<CardDescription class="text-xs">{adminStrings.recentBooksDesc}</CardDescription>
		</div>
		<Button href={contentHref} variant="ghost" size="sm" class="gap-1 text-xs">
			{strings.common.allBooks}
			<ArrowRight class="h-3.5 w-3.5" />
		</Button>
	</CardHeader>
	<CardContent>
		{#if recentBooks.length === 0}
			<div class="py-8 text-center text-sm text-muted-foreground">
				{adminStrings.recentBooksEmpty}
			</div>
		{:else}
			<div class="divide-y divide-border/40">
				{#each recentBooks as book (book.id)}
					<div class="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
						<div class="flex w-full min-w-0 items-center gap-3 sm:w-auto">
							{#if book.coverUrl}
								<img
									src={book.coverUrl}
									alt={book.title}
									class="h-12 w-9 shrink-0 rounded border border-border/40 object-cover shadow-xs"
								/>
							{:else}
								<div class="flex h-12 w-9 shrink-0 items-center justify-center rounded bg-muted">
									<BookOpen class="h-4 w-4 text-muted-foreground" />
								</div>
							{/if}
							<div class="min-w-0">
								<p class="line-clamp-2 text-sm leading-snug font-medium">{book.title}</p>
								<p class="truncate text-xs text-muted-foreground">
									{book.description || adminStrings.noDescription}
								</p>
							</div>
						</div>
						<div
							class="flex flex-wrap items-center gap-2 self-start pl-12 sm:shrink-0 sm:self-auto sm:pl-0"
						>
							<Button href={contentHref + '?edit=' + book.id} variant="outline" size="sm">
								{strings.common.edit}
							</Button>
							<Button
								href={resolve('/books/[bookId]', { bookId: book.id })}
								variant="ghost"
								size="sm">{adminStrings.previewBtn}</Button
							>
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</CardContent>
</Card>
