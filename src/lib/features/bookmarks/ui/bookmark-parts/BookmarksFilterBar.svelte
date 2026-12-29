<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { X } from '@lucide/svelte';
	import { Search } from '$lib/shared/ui/search';
	import { strings } from '$lib/shared/constants';
	import { FilterSelect, SortSelect } from '$lib/shared/ui/select-field';
	import {
		hasActiveBookmarkFilters,
		type BookmarkBookOption,
		type BookmarkFilters,
		type BookmarkKindFilter,
		type BookmarkSort
	} from './bookmark-filters';

	interface Props {
		filters: BookmarkFilters;
		bookOptions: BookmarkBookOption[];
		found: number;
		total: number;
		onReset: () => void;
	}

	let { filters = $bindable(), bookOptions, found, total, onReset }: Props = $props();

	const hasActiveFilters = $derived(hasActiveBookmarkFilters(filters));
	const fieldLabel = 'text-[10px] font-semibold tracking-wider text-muted-foreground uppercase';

	const bookSelectOptions = $derived([
		{ value: 'all', label: strings.bookmarks.allBooks },
		...bookOptions.map((option) => ({ value: option.id, label: option.title }))
	]);

	const kindOptions = [
		{ value: 'all', label: strings.bookmarks.typeAll },
		{ value: 'chapters', label: strings.bookmarks.typeChapters },
		{ value: 'broadcasts', label: strings.bookmarks.typeBroadcasts },
		{ value: 'clips', label: strings.bookmarks.typeClips },
		{ value: 'notes', label: strings.bookmarks.typeNotes }
	];

	const sortOptions = [
		{ value: 'new', label: strings.bookmarks.sortNew },
		{ value: 'old', label: strings.bookmarks.sortOld },
		{ value: 'chapter', label: strings.bookmarks.sortChapter }
	];

	function selectKind(value: string) {
		filters.kind = value as BookmarkKindFilter;
	}

	function selectSort(value: string) {
		filters.sort = value as BookmarkSort;
	}
</script>

<Card class="mb-6 gap-2.5 overflow-visible p-4">
	<div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
		<div class="space-y-1">
			<span class={fieldLabel}>{strings.bookmarks.searchLabel}</span>
			<Search
				bind:value={filters.query}
				placeholder={strings.bookmarks.searchPlaceholder}
				ariaLabel={strings.bookmarks.searchLabel}
			/>
		</div>
		<label class="space-y-1">
			<span class={fieldLabel}>{strings.bookmarks.bookLabel}</span>
			<FilterSelect
				width="full"
				value={filters.bookId}
				options={bookSelectOptions}
				ariaLabel={strings.bookmarks.bookLabel}
				onValueChange={(value) => (filters.bookId = value)}
			/>
		</label>
		<label class="space-y-1">
			<span class={fieldLabel}>{strings.bookmarks.typeLabel}</span>
			<FilterSelect
				width="full"
				value={filters.kind}
				options={kindOptions}
				ariaLabel={strings.bookmarks.typeLabel}
				onValueChange={selectKind}
			/>
		</label>
		<label class="space-y-1">
			<span class={fieldLabel}>{strings.bookmarks.sortLabel}</span>
			<SortSelect
				width="full"
				value={filters.sort}
				options={sortOptions}
				ariaLabel={strings.bookmarks.sortLabel}
				onValueChange={selectSort}
			/>
		</label>
	</div>
	<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
		<span>{strings.bookmarks.foundCount(found, total)}</span>
		{#if hasActiveFilters}
			<button
				type="button"
				class="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
				onclick={onReset}
			>
				<X class="h-3.5 w-3.5" />
				{strings.bookmarks.resetFilters}
			</button>
		{/if}
	</div>
</Card>
