<script lang="ts">
	import { LayoutGrid, List as ListIcon } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { formatDuration, pluralRu } from '$lib/shared/lib/utils';
	import { SortSelect } from '$lib/shared/ui/select-field';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { isBookVolumesSort, type BookVolumesSort, type BookVolumesView } from './book-page';

	interface Props {
		title: string;
		description?: string | null;
		coverUrl?: string | null;
		blurhash?: string | null;
		volumeCount?: number;
		chapterCount?: number;
		durationSeconds?: number;
		sortMode?: BookVolumesSort;
		viewMode?: BookVolumesView;
	}

	let {
		title,
		description = null,
		coverUrl = null,
		blurhash = null,
		volumeCount = 0,
		chapterCount = 0,
		durationSeconds = 0,
		sortMode = $bindable('order'),
		viewMode = $bindable('grid')
	}: Props = $props();

	const viewOptions = [
		{ value: 'grid' as const, label: strings.books.viewGridAria, icon: LayoutGrid },
		{ value: 'list' as const, label: strings.books.viewListAria, icon: ListIcon }
	];

	const sortOptions = [
		{ value: 'order', label: strings.books.sortOrder },
		{ value: 'new', label: strings.books.sortNew },
		{ value: 'title', label: strings.books.sortTitle }
	];

	function selectSort(value: string) {
		if (isBookVolumesSort(value)) sortMode = value;
	}
</script>

<div class="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
	<div class="flex min-w-0 flex-1 items-start gap-5">
		{#if coverUrl}
			<div
				class="hidden w-24 shrink-0 overflow-hidden rounded-xl border border-border/60 sm:block lg:w-28"
			>
				<BlurhashImage
					src={coverUrl}
					{blurhash}
					alt={title}
					width={300}
					height={400}
					class="aspect-3/4"
					imgClass="transition-transform duration-300 hover:scale-[1.02]"
					loading="eager"
					fetchpriority="high"
				/>
			</div>
		{/if}
		<div class="min-w-0">
			<h1 class="type-page-title">
				{title}
			</h1>
			{#if description}
				<p
					class="mt-2 line-clamp-3 max-w-2xl text-sm leading-relaxed text-pretty text-muted-foreground sm:text-base"
				>
					{description}
				</p>
			{/if}
			{#if volumeCount > 0}
				<p class="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
					<span>
						{volumeCount}
						{pluralRu(volumeCount, ...strings.books.volumeForms)}
					</span>
					{#if chapterCount > 0}
						<span>
							{chapterCount}
							{pluralRu(chapterCount, ...strings.books.chapterForms)}
						</span>
					{/if}
					{#if durationSeconds > 0}
						<span>{formatDuration(durationSeconds)}</span>
					{/if}
				</p>
			{/if}
		</div>
	</div>

	<div class="flex flex-wrap items-center gap-2 self-start sm:self-auto">
		<SortSelect
			value={sortMode}
			options={sortOptions}
			ariaLabel={strings.books.sortVolumesAria}
			onValueChange={selectSort}
		/>

		<div class="flex items-center gap-1 rounded-lg border border-border/50 bg-muted/50 p-1">
			{#each viewOptions as option (option.value)}
				{@const Icon = option.icon}
				<button
					type="button"
					class="flex h-11 w-11 items-center justify-center rounded-md transition-colors {viewMode ===
					option.value
						? 'bg-background text-foreground shadow-sm'
						: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
					onclick={() => (viewMode = option.value)}
					aria-pressed={viewMode === option.value}
					aria-label={option.label}
				>
					<Icon class="h-5 w-5" />
				</button>
			{/each}
		</div>
	</div>
</div>
