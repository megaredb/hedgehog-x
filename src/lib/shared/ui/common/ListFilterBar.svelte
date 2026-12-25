<script lang="ts" module>
	import type { FilterOption as FilterOptionContract } from './filter-bar';

	export type FilterOption = FilterOptionContract;
</script>

<script lang="ts">
	import { Search, X } from '@lucide/svelte';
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

	const fieldLabelClass =
		'text-[10px] font-semibold tracking-wider text-muted-foreground uppercase';
	const fieldControlClass =
		'h-9 w-full rounded-md border border-input bg-background text-xs shadow-xs outline-none focus:border-ring focus:ring-2 focus:ring-ring/30';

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

<div class="space-y-2.5">
	<div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
		<label class="space-y-1">
			<span class={fieldLabelClass}>{strings.filterBar.searchLabel}</span>
			<div class="relative">
				<Search
					class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
				/>
				<input
					bind:value={search}
					placeholder={searchPlaceholder}
					class="{fieldControlClass} pr-2.5 pl-8"
				/>
			</div>
		</label>
		{#each selectFields as field (field.key)}
			<label class="space-y-1">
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

	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-center gap-1.5">
			{#each chips as chip (chip.field)}
				<button
					type="button"
					class="inline-flex h-6 items-center gap-1 rounded-md border bg-muted/40 px-2 text-[10px] text-muted-foreground"
					onclick={() => clearFilter(chip.field)}
				>
					{chip.label}
					<X class="h-3 w-3" />
				</button>
			{/each}
			{#if hasFilters}
				<button
					type="button"
					class="h-6 px-1 text-[10px] text-muted-foreground transition hover:text-foreground"
					onclick={reset}
				>
					{strings.filterBar.resetAll}
				</button>
			{/if}
		</div>
		<span class="text-[10px] text-muted-foreground"
			>{strings.filterBar.foundCount(resultCount, totalCount)}</span
		>
	</div>
</div>
