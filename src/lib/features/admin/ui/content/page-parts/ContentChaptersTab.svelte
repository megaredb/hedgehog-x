<script lang="ts">
	import { ArrowDown, ArrowUp, Disc3, Plus, Upload } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { PaginationBar } from '$lib/shared/ui/pagination';
	import { Table, TableBody, TableHead, TableHeader, TableRow } from '$lib/shared/ui/table';
	import type { AdminArchiveTrack, AdminBook, AdminChapter, AdminVolume } from '../types';
	import {
		CHAPTER_SORT_OPTIONS,
		contentPlural,
		type ChapterSort,
		type SortDirection
	} from './content-page';
	import ContentChapterRow from './ContentChapterRow.svelte';

	let {
		volume,
		book,
		chapters,
		tracksByChapter,
		totalDuration,
		sort,
		direction,
		pagination,
		onSortChange,
		onToggleDirection,
		onPageChange,
		onAdd,
		onImport,
		onEdit,
		onPlay,
		onChapterDeleted,
		onError
	}: {
		volume: AdminVolume;
		book: AdminBook | null;
		chapters: AdminChapter[];
		tracksByChapter: Record<string, AdminArchiveTrack[]>;
		totalDuration: number;
		sort: ChapterSort;
		direction: SortDirection;
		pagination: { page: number; pageSize: number; total: number };
		onSortChange: (sort: string) => void;
		onToggleDirection: () => void;
		onPageChange: (page: number) => void;
		onAdd: () => void;
		onImport: () => void;
		onEdit: (chapter: AdminChapter) => void;
		onPlay: (chapter: AdminChapter) => void;
		onChapterDeleted: (id: string) => void;
		onError: (message: string) => void;
	} = $props();
</script>

<Card class="border-border/50">
	<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
		<div>
			<CardTitle class="flex items-center gap-2 text-base">
				<Disc3 class="h-4 w-4 text-primary" />
				{adminStrings.contentChaptersLabel}
			</CardTitle>
			<CardDescription class="mt-1 text-xs">
				{volume.chapterCount}
				{contentPlural(volume.chapterCount, adminStrings.contentChapterForms)} · {formatDuration(
					totalDuration
				)}{adminStrings.contentTotalDurationSuffix}
			</CardDescription>
		</div>
		<div class="flex flex-wrap items-center justify-end gap-1.5">
			<select
				value={sort}
				onchange={(event) => onSortChange(event.currentTarget.value)}
				aria-label={adminStrings.contentSortChaptersAria}
				class="flex h-8 rounded-md border border-input bg-background px-2 text-xs shadow-xs"
			>
				{#each CHAPTER_SORT_OPTIONS as option (option.value)}
					<option value={option.value}>{option.label}</option>
				{/each}
			</select>
			<Button
				size="icon-sm"
				variant="outline"
				title={direction === 'asc'
					? adminStrings.contentChaptersAsc
					: adminStrings.contentChaptersDesc}
				aria-label={direction === 'asc'
					? adminStrings.contentChaptersAsc
					: adminStrings.contentChaptersDesc}
				onclick={onToggleDirection}
			>
				{#if direction === 'asc'}
					<ArrowUp class="h-3.5 w-3.5" />
				{:else}
					<ArrowDown class="h-3.5 w-3.5" />
				{/if}
			</Button>
			<Button size="sm" class="gap-1.5" onclick={onAdd}>
				<Plus class="h-3.5 w-3.5" />
				{adminStrings.contentAddChapterBtn}
			</Button>
			<Button size="sm" variant="outline" class="gap-1.5" onclick={onImport}>
				<Upload class="h-3.5 w-3.5" />
				{adminStrings.driveImportButton}
			</Button>
		</div>
	</CardHeader>
	<CardContent class="p-0">
		{#if chapters.length === 0}
			<div class="flex flex-col items-center gap-1 px-4 py-12 text-center">
				<Disc3 class="h-8 w-8 text-muted-foreground" />
				<p class="text-sm font-medium">{adminStrings.contentNoChaptersYet}</p>
				<p class="text-xs text-muted-foreground">
					{adminStrings.contentNoChaptersHint}
				</p>
				<Button size="sm" class="mt-2 gap-1.5" onclick={onAdd}>
					<Plus class="h-4 w-4" />
					{adminStrings.contentAddFirstChapterBtn}
				</Button>
			</div>
		{:else}
			<Table class="table-fixed">
				<TableHeader>
					<TableRow>
						<TableHead class="w-14">{adminStrings.contentColNumber}</TableHead>
						<TableHead>{adminStrings.contentColChapter}</TableHead>
						<TableHead class="hidden w-24 sm:table-cell">{adminStrings.contentColTime}</TableHead>
						<TableHead class="hidden w-16 md:table-cell">{adminStrings.contentColTg}</TableHead>
						<TableHead class="hidden w-24 sm:table-cell"
							>{adminStrings.contentColVersions}</TableHead
						>
						<TableHead class="w-38 text-right sm:w-30">{adminStrings.contentColActions}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#each chapters as chapter (chapter.id)}
						<ContentChapterRow
							{chapter}
							volumeId={volume.id}
							bookId={book?.id ?? null}
							tracks={tracksByChapter[chapter.id] ?? []}
							onEdit={() => onEdit(chapter)}
							onPlay={() => onPlay(chapter)}
							onDeleted={() => onChapterDeleted(chapter.id)}
							{onError}
						/>
					{/each}
				</TableBody>
			</Table>
			{#if pagination.total > pagination.pageSize}
				<div class="border-t border-border/50 px-4 py-1">
					<PaginationBar
						totalItems={pagination.total}
						page={pagination.page}
						pageSize={pagination.pageSize}
						{onPageChange}
					/>
				</div>
			{/if}
		{/if}
	</CardContent>
</Card>
