import { strings } from '$lib/shared/constants';

export interface FilterOption {
	value: string;
	label: string;
}

export const FILTER_PERIOD_OPTIONS: readonly FilterOption[] = [
	{ value: 'all', label: strings.filterBar.periodAll },
	{ value: '30', label: strings.filterBar.period30Days },
	{ value: '365', label: strings.filterBar.periodYear }
];

export const DEFAULT_FILTER_PERIOD = 'all';
export const DEFAULT_FILTER_SORT = 'new';

export interface FilterBarValues {
	search: string;
	period: string;
	source: string;
}

/** The reset action is only offered when a query, period or source narrows the list. */
export function hasActiveListFilters({ search, period, source }: FilterBarValues): boolean {
	return (
		search.trim() !== '' || period !== DEFAULT_FILTER_PERIOD || source !== DEFAULT_FILTER_PERIOD
	);
}

export interface ActiveFilterChip {
	field: 'period' | 'source';
	label: string;
}

/** Labels of the removable chips for the currently active period/source filters. */
export function getActiveFilterChips({
	period,
	source,
	sourceOptions
}: {
	period: string;
	source: string;
	sourceOptions: readonly FilterOption[];
}): ActiveFilterChip[] {
	const chips: ActiveFilterChip[] = [];
	if (period !== DEFAULT_FILTER_PERIOD) {
		const option = FILTER_PERIOD_OPTIONS.find((candidate) => candidate.value === period);
		if (option) chips.push({ field: 'period', label: option.label });
	}
	if (source !== DEFAULT_FILTER_PERIOD) {
		const option = sourceOptions.find((candidate) => candidate.value === source);
		if (option) chips.push({ field: 'source', label: option.label });
	}
	return chips;
}
