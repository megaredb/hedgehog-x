<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Tabs, type TabItem } from '$lib/shared/ui/tabs';
	import { Search } from '@lucide/svelte';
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
	<div class="relative w-full min-w-0 sm:max-w-md">
		<Search class="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
		<Input
			type="search"
			name="q"
			value={searchQuery}
			placeholder={adminStrings.broadcastsSearchPlaceholder}
			aria-label={adminStrings.broadcastsSearchAria}
			class="pl-8"
			maxlength={80}
		/>
	</div>
	<Button type="submit" variant="outline" size="sm">
		{adminStrings.broadcastsFindBtn}
	</Button>
	{#if searchQuery}
		<Button type="button" variant="ghost" size="sm" onclick={onClear}>
			{adminStrings.broadcastsResetBtn}
		</Button>
	{/if}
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
