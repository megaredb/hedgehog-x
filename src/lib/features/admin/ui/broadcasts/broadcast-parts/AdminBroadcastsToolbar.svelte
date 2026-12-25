<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Search } from '$lib/shared/ui/search';
	import { Tabs, type TabItem } from '$lib/shared/ui/tabs';
	import {
		broadcastFilterTabs,
		type BroadcastFilter,
		type BroadcastStats
	} from './admin-broadcasts';

	let {
		searchQuery = '',
		activeFilter = 'all',
		stats,
		onSearch,
		onClear,
		onFilter
	}: {
		searchQuery?: string;
		activeFilter?: BroadcastFilter;
		stats: BroadcastStats;
		onSearch: (raw: string) => void;
		onClear: () => void;
		onFilter: (filter: BroadcastFilter) => void;
	} = $props();

	const filterTabs = $derived<TabItem<BroadcastFilter>[]>(broadcastFilterTabs(stats));

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		const form = event.currentTarget as HTMLFormElement;
		const value = new FormData(form).get('q');
		onSearch(typeof value === 'string' ? value : '');
	}
</script>

<form
	class="flex w-full flex-wrap items-center gap-2"
	method="GET"
	role="search"
	onsubmit={handleSubmit}
>
	<Search
		class="w-full min-w-0 sm:max-w-md"
		name="q"
		value={searchQuery}
		placeholder={adminStrings.broadcastsSearchPlaceholder}
		ariaLabel={adminStrings.broadcastsSearchAria}
		maxlength={80}
		{onClear}
		clearLabel={adminStrings.broadcastsResetBtn}
	/>
	<Button type="submit" variant="outline" size="sm">
		{adminStrings.broadcastsFindBtn}
	</Button>
	{#if activeFilter !== 'all'}
		<input type="hidden" name="filter" value={activeFilter} />
	{/if}
</form>
<Tabs
	items={filterTabs}
	value={activeFilter}
	onValueChange={onFilter}
	ariaLabel={adminStrings.broadcastsFilterAria}
/>
