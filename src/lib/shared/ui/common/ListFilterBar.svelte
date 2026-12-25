<script lang="ts" module>
	import type { FilterOption as FilterOptionContract } from './filter-bar';

	export type FilterOption = FilterOptionContract;
</script>

<script lang="ts">
	import { X } from '@lucide/svelte';
	import { Search } from '$lib/shared/ui/search';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import { FilterSelect, SortSelect, type SelectFieldOption } from '$lib/shared/ui/select-field';
	import {
		DEFAULT_FILTER_PERIOD,
		DEFAULT_FILTER_SORT,
		FILTER_PERIOD_OPTIONS,
		getActiveFilterChips,
		hasActiveListFilters,
		type ActiveFilterChip,
		type FilterOption as FilterOptionShape
	} from './filter-bar';

	let {
		search = $bindable(''),
		period = $bindable('all'),
		source = $bindable('all'),
		sort = $bindable('new'),
		searchPlaceholder = strings.filterBar.searchPlaceholder,
		sourceOptions,
		sortOptions,
		resultCount,
		totalCount,
		onReset
	}: {
		search?: string;
		period?: string;
		source?: string;
		sort?: string;
		searchPlaceholder?: string;
		sourceOptions: FilterOptionShape[];
		sortOptions: FilterOptionShape[];
		resultCount: number;
		totalCount: number;
		onReset?: () => void;
	} = $props();

	type FilterField = {
		key: 'period' | 'source' | 'sort';
		label: string;
		value: string;
		options: SelectFieldOption[];
		onchange: (value: string) => void;
	};

	const fieldLabelClass = 'text-xs font-medium text-muted-foreground';

	const selectFields = $derived<FilterField[]>([
		{
			key: 'period',
			label: strings.filterBar.periodLabel,
			value: period,
			options: [...FILTER_PERIOD_OPTIONS],
			onchange: (value) => (period = value)
		},
		{
			key: 'source',
			label: strings.filterBar.sourceLabel,
			value: source,
			options: sourceOptions,
			onchange: (value) => (source = value)
		},
		{
			key: 'sort',
			label: strings.filterBar.sortLabel,
			value: sort,
			options: sortOptions,
			onchange: (value) => (sort = value)
		}
	]);

	const chips = $derived(getActiveFilterChips({ period, source, sourceOptions }));
	const hasFilters = $derived(hasActiveListFilters({ search, period, source }));

	function clearFilter(field: ActiveFilterChip['field']) {
		if (field === 'period') period = DEFAULT_FILTER_PERIOD;
		else source = DEFAULT_FILTER_PERIOD;
	}

	function reset() {
		search = '';
		period = DEFAULT_FILTER_PERIOD;
		source = DEFAULT_FILTER_PERIOD;
		sort = DEFAULT_FILTER_SORT;
		onReset?.();
	}
</script>

<div class="space-y-3">
	<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
		<div class="space-y-1.5">
			<span class={fieldLabelClass}>{strings.filterBar.searchLabel}</span>
			<Search
				bind:value={search}
				placeholder={searchPlaceholder}
				ariaLabel={strings.filterBar.searchLabel}
			/>
		</div>
		{#each selectFields as field (field.key)}
			<label class="space-y-1.5">
				<span class={fieldLabelClass}>{field.label}</span>
				{#if field.key === 'sort'}
					<SortSelect
						width="full"
						value={field.value}
						options={field.options}
						ariaLabel={field.label}
						onValueChange={field.onchange}
					/>
				{:else}
					<FilterSelect
						width="full"
						value={field.value}
						options={field.options}
						ariaLabel={field.label}
						onValueChange={field.onchange}
					/>
				{/if}
			</label>
		{/each}
	</div>

	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex flex-wrap items-center gap-2">
			{#each chips as chip (chip.field)}
				<Button
					type="button"
					variant="secondary"
					size="xs"
					aria-label={strings.filterBar.removeFilterAria(chip.label)}
					onclick={() => clearFilter(chip.field)}
				>
					{chip.label}
					<X class="size-3" aria-hidden="true" />
				</Button>
			{/each}
			{#if hasFilters}
				<Button
					type="button"
					variant="ghost"
					size="xs"
					class="text-muted-foreground"
					onclick={reset}
				>
					{strings.filterBar.resetAll}
				</Button>
			{/if}
		</div>
		<span class="text-xs text-muted-foreground"
			>{strings.filterBar.foundCount(resultCount, totalCount)}</span
		>
	</div>
</div>
