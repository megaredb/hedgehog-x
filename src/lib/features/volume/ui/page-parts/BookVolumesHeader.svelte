<script lang="ts">
	import { LayoutGrid, List as ListIcon } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { SortSelect } from '$lib/shared/ui/select-field';
	import { isBookVolumesSort, type BookVolumesSort, type BookVolumesView } from './book-page';

	interface Props {
		title: string;
		sortMode?: BookVolumesSort;
		viewMode?: BookVolumesView;
	}

	let { title, sortMode = $bindable('order'), viewMode = $bindable('grid') }: Props = $props();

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

<div class="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
	<div>
		<h1 class="type-page-title">
			{title}
		</h1>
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
