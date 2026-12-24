<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Disc3 } from '@lucide/svelte';
	import AnalyticsTopRow from './AnalyticsTopRow.svelte';
	import { chapterSubtitle, type AnalyticsTopChapter } from './analytics-view';

	let { topChapters }: { topChapters: readonly AnalyticsTopChapter[] } = $props();
</script>

<Card class="border-border/50">
	<CardHeader>
		<CardTitle class="flex items-center gap-2 text-base">
			<Disc3 class="h-4 w-4 text-purple-500" />
			{adminStrings.analyticsTopChaptersTitle}
		</CardTitle>
		<CardDescription>{adminStrings.analyticsTopChaptersDesc}</CardDescription>
	</CardHeader>
	<CardContent>
		{#if topChapters.length === 0}
			<p class="py-6 text-center text-xs text-muted-foreground">
				{adminStrings.analyticsNoChapterData}
			</p>
		{:else}
			<div class="space-y-3">
				{#each topChapters as chapter, i (`${chapter.chapterId}:${chapter.versionId}`)}
					<AnalyticsTopRow
						rank={i + 1}
						title={chapter.chapterTitle}
						subtitle={chapterSubtitle(chapter)}
						duration={chapter.formattedDuration}
					/>
				{/each}
			</div>
		{/if}
	</CardContent>
</Card>
