<script lang="ts">
	import { LayoutGrid, List as ListIcon } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { SortSelect } from '$lib/shared/ui/select-field';
	import { ViewModeSwitch } from '$lib/shared/ui/view-mode-switch';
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

<div class="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
	<h1 class="type-page-title min-w-0">{title}</h1>

	<div class="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
		<SortSelect
			value={sortMode}
			options={sortOptions}
			ariaLabel={strings.books.sortVolumesAria}
			onValueChange={selectSort}
		/>

		<ViewModeSwitch
			items={viewOptions}
			bind:value={viewMode}
			ariaLabel={strings.books.viewModeAria}
		/>
	</div>
</div>
