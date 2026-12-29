<script lang="ts">
	import type { Snippet } from 'svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Search } from '$lib/shared/ui/search';
	import { Tabs, type TabItem } from '$lib/shared/ui/tabs';
	import { X } from '@lucide/svelte';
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
		onFilter,
		children
	}: {
		searchQuery?: string;
		activeFilter?: BroadcastFilter;
		stats: BroadcastStats;
		onSearch: (raw: string) => void;
		onClear: () => void;
		onFilter: (filter: BroadcastFilter) => void;
		children?: Snippet;
	} = $props();

	const filterTabs = $derived<TabItem<BroadcastFilter>[]>(broadcastFilterTabs(stats));
	let debounceTimer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => () => clearTimeout(debounceTimer));

	function handleQueryInput(value: string) {
		clearTimeout(debounceTimer);
		debounceTimer = setTimeout(() => onSearch(value), 250);
	}

	function clearSearch() {
		clearTimeout(debounceTimer);
		onClear();
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		clearTimeout(debounceTimer);
		const form = event.currentTarget as HTMLFormElement;
		const value = new FormData(form).get('q');
		onSearch(typeof value === 'string' ? value : '');
	}
</script>

<div class="flex flex-wrap items-center gap-3">
	<div class="w-full min-w-0 overflow-x-auto sm:w-auto">
		<Tabs
			items={filterTabs}
			value={activeFilter}
			onValueChange={onFilter}
			ariaLabel={adminStrings.broadcastsFilterAria}
		/>
	</div>

	<div class="ml-auto flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-1 sm:justify-end">
		<form
			class="flex min-w-0 flex-1 basis-full items-center gap-2 sm:w-[300px] sm:flex-none sm:basis-auto"
			method="GET"
			role="search"
			onsubmit={handleSubmit}
		>
			<Search
				class="min-w-0 flex-1 sm:w-64"
				name="q"
				value={searchQuery}
				onValueChange={handleQueryInput}
				placeholder={adminStrings.broadcastsSearchPlaceholder}
				ariaLabel={adminStrings.broadcastsSearchAria}
				maxlength={80}
				clearable={false}
			/>
			{#if searchQuery}
				<Button
					type="button"
					variant="ghost"
					size="sm"
					onclick={clearSearch}
					class="h-9 shrink-0 gap-1.5"
				>
					<X class="h-3.5 w-3.5" />
					{adminStrings.broadcastsResetBtn}
				</Button>
			{/if}
		</form>
		<div class="flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto">
			{@render children?.()}
		</div>
	</div>
</div>
