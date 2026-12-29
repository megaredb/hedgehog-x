<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { BookOpen } from '@lucide/svelte';
	import AnalyticsTopRow from './AnalyticsTopRow.svelte';
	import { bookSessionsLabel, type AnalyticsTopBook } from './analytics-view';

	let { topBooks }: { topBooks: readonly AnalyticsTopBook[] } = $props();
</script>

<Card class="border-border/50">
	<CardHeader>
		<CardTitle class="flex items-center gap-2 text-base">
			<BookOpen class="h-4 w-4 text-blue-500" />
			{adminStrings.analyticsTopBooksTitle}
		</CardTitle>
		<CardDescription>{adminStrings.analyticsTopBooksDesc}</CardDescription>
	</CardHeader>
	<CardContent>
		{#if topBooks.length === 0}
			<p class="py-6 text-center text-xs text-muted-foreground">
				{adminStrings.analyticsNoBookData}
			</p>
		{:else}
			<div class="space-y-3">
				{#each topBooks as book, i (book.bookId)}
					<AnalyticsTopRow
						rank={i + 1}
						title={book.title}
						subtitle={bookSessionsLabel(book.sessionsCount)}
						duration={book.formattedDuration}
					/>
				{/each}
			</div>
		{/if}
	</CardContent>
</Card>
