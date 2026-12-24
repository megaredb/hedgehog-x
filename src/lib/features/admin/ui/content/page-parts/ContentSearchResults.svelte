<script lang="ts">
	import { Archive, BookOpen, Disc3, Layers, Search } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { formatDuration } from '$lib/shared/lib/utils';
	import {
		contentStatusLabel,
		contentStatusVariant,
		contentVolumeNumberLabel,
		type ContentSearchData
	} from './content-page';
	import ContentSearchHitRow from './ContentSearchHitRow.svelte';

	let {
		search,
		onClear,
		onOpenBook,
		onOpenVolume,
		onOpenChapter,
		onOpenIllustration
	}: {
		search: ContentSearchData;
		onClear: () => void;
		onOpenBook: (bookId: string) => void;
		onOpenVolume: (bookId: string, volumeId: string) => void;
		onOpenChapter: (bookId: string, volumeId: string, chapterId: string) => void;
		onOpenIllustration: (bookId: string, volumeId: string) => void;
	} = $props();
</script>

<section class="space-y-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<h2 class="flex items-center gap-2 text-sm font-semibold">
				<Search class="h-4 w-4 text-primary" />
				{adminStrings.contentSearchResultsPrefix}{search.q}{adminStrings.contentSearchResultsSuffix}
			</h2>
			<p class="mt-1 text-xs text-muted-foreground">
				{adminStrings.contentSearchResultsDesc}
			</p>
		</div>
		<Button variant="outline" size="sm" onclick={onClear}>
			{adminStrings.contentClearSearchBtn}
		</Button>
	</div>

	{#if search.total === 0}
		<Card class="border-border/50">
			<CardContent class="flex flex-col items-center gap-2 py-16 text-center">
				<Search class="h-9 w-9 text-muted-foreground" />
				<p class="text-sm font-medium">{adminStrings.analyticsNothingFound}</p>
				<p class="max-w-sm text-xs text-muted-foreground">
					{adminStrings.contentSearchEmptyHint}
				</p>
			</CardContent>
		</Card>
	{:else}
		<div class="grid gap-3 lg:grid-cols-2">
			{#if search.books.length > 0}
				<Card class="border-border/50">
					<CardHeader class="pb-2">
						<CardTitle class="text-sm">
							{adminStrings.contentBooksLabel} ({search.books.length})
						</CardTitle>
					</CardHeader>
					<CardContent class="space-y-1">
						{#each search.books as hit (hit.id)}
							<ContentSearchHitRow onclick={() => onOpenBook(hit.id)}>
								{#if hit.coverUrl}
									<BlurhashImage
										src={hit.coverUrl}
										alt=""
										class="h-12 w-8 shrink-0 rounded object-cover"
										blurhash={hit.blurhash}
									/>
								{:else}
									<BookOpen class="h-4 w-4 shrink-0 text-muted-foreground" />
								{/if}
								<div class="min-w-0 flex-1">
									<p class="truncate text-sm font-medium">{hit.title}</p>
									<p class="truncate font-mono text-[10px] text-muted-foreground">{hit.id}</p>
								</div>
								<Badge variant={contentStatusVariant(hit.status)} class="text-xs">
									{contentStatusLabel(hit.status)}
								</Badge>
							</ContentSearchHitRow>
						{/each}
					</CardContent>
				</Card>
			{/if}

			{#if search.volumes.length > 0}
				<Card class="border-border/50">
					<CardHeader class="pb-2">
						<CardTitle class="text-sm">
							{adminStrings.contentVolumesLabel} ({search.volumes.length})
						</CardTitle>
					</CardHeader>
					<CardContent class="space-y-1">
						{#each search.volumes as hit (hit.id)}
							<ContentSearchHitRow onclick={() => onOpenVolume(hit.bookId, hit.id)}>
								<Layers class="h-4 w-4 shrink-0 text-muted-foreground" />
								<div class="min-w-0 flex-1">
									<p class="truncate text-sm font-medium">
										{contentVolumeNumberLabel(hit.volumeNumber)}: {hit.title}
									</p>
									<p class="truncate text-xs text-muted-foreground">{hit.bookTitle}</p>
								</div>
							</ContentSearchHitRow>
						{/each}
					</CardContent>
				</Card>
			{/if}

			{#if search.chapters.length > 0}
				<Card class="border-border/50">
					<CardHeader class="pb-2">
						<CardTitle class="text-sm">
							{adminStrings.contentChaptersLabel} ({search.chapters.length})
						</CardTitle>
					</CardHeader>
					<CardContent class="space-y-1">
						{#each search.chapters as hit (hit.id)}
							<ContentSearchHitRow onclick={() => onOpenChapter(hit.bookId, hit.volumeId, hit.id)}>
								<Disc3 class="h-4 w-4 shrink-0 text-muted-foreground" />
								<div class="min-w-0 flex-1">
									<p class="truncate text-sm font-medium">
										{adminStrings.chapterRangeSinglePrefix}{hit.chapterNumber}: {hit.title}
									</p>
									<p class="truncate text-xs text-muted-foreground">
										{hit.bookTitle} · {contentVolumeNumberLabel(hit.volumeNumber)} · {formatDuration(
											hit.durationSeconds
										)}
									</p>
								</div>
							</ContentSearchHitRow>
						{/each}
					</CardContent>
				</Card>
			{/if}

			{#if search.tracks.length > 0}
				<Card class="border-border/50">
					<CardHeader class="pb-2">
						<CardTitle class="text-sm">
							{adminStrings.chapterArchiveTitle} ({search.tracks.length})
						</CardTitle>
					</CardHeader>
					<CardContent class="space-y-1">
						{#each search.tracks as hit (hit.id)}
							<ContentSearchHitRow
								onclick={() => onOpenChapter(hit.bookId, hit.volumeId, hit.chapterId)}
							>
								<Archive class="h-4 w-4 shrink-0 text-muted-foreground" />
								<div class="min-w-0 flex-1">
									<p class="truncate text-sm font-medium">{hit.title}</p>
									<p class="truncate text-xs text-muted-foreground">
										{hit.bookTitle} · {contentVolumeNumberLabel(hit.volumeNumber)} · {adminStrings.chapterRangeSinglePrefix}{hit.chapterNumber}:
										{hit.chapterTitle}
									</p>
								</div>
								<Badge variant="outline" class="text-[10px]">{hit.versionId}</Badge>
							</ContentSearchHitRow>
						{/each}
					</CardContent>
				</Card>
			{/if}

			{#if search.illustrations.length > 0}
				<Card class="border-border/50">
					<CardHeader class="pb-2">
						<CardTitle class="text-sm">
							{adminStrings.contentIllustrationsLabel} ({search.illustrations.length})
						</CardTitle>
					</CardHeader>
					<CardContent class="space-y-1">
						{#each search.illustrations as hit (hit.id)}
							<ContentSearchHitRow onclick={() => onOpenIllustration(hit.bookId, hit.volumeId)}>
								<BlurhashImage
									src={hit.imageUrl}
									alt=""
									class="h-10 w-14 shrink-0 rounded object-cover"
									blurhash={hit.blurhash}
								/>
								<div class="min-w-0 flex-1">
									<p class="truncate text-sm font-medium">
										{hit.caption || adminStrings.contentNoCaption}
									</p>
									<p class="truncate text-xs text-muted-foreground">
										{hit.bookTitle} · {contentVolumeNumberLabel(hit.volumeNumber)}
									</p>
								</div>
							</ContentSearchHitRow>
						{/each}
					</CardContent>
				</Card>
			{/if}
		</div>
	{/if}
</section>
