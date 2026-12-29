<script lang="ts">
	import { Search } from '$lib/shared/ui/search';
	import { strings } from '$lib/shared/constants';
	import { SortSelect } from '$lib/shared/ui/select-field';
	import type { BookmarkSort } from './bookmarks-view';

	interface Props {
		query?: string;
		sort?: BookmarkSort;
	}

	let { query = $bindable(''), sort = $bindable<BookmarkSort>('new') }: Props = $props();

	const sortOptions = [
		{ value: 'new', label: strings.bookmarks.sortNew },
		{ value: 'old', label: strings.bookmarks.sortOld },
		{ value: 'chapter', label: strings.bookmarks.sortChapter }
	];

	function selectSort(value: string) {
		sort = value as BookmarkSort;
	}
</script>

<div
	class="flex flex-col gap-2 border-b border-border/50 bg-muted/20 p-3 sm:flex-row sm:items-center"
>
	<Search
		class="flex-1"
		bind:value={query}
		placeholder={strings.bookmarks.searchPlaceholder}
		ariaLabel={strings.bookmarks.searchLabel}
	/>
	<SortSelect
		value={sort}
		options={sortOptions}
		ariaLabel={strings.bookmarks.sortLabel}
		onValueChange={selectSort}
	/>
</div>
