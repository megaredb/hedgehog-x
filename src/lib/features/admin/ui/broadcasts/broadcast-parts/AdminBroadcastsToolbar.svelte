<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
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
<div class="flex flex-wrap items-center gap-2">
	{#each broadcastFilterTabs(stats) as tab (tab.value)}
		<button
			type="button"
			class="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition {activeFilter ===
			tab.value
				? 'border-primary bg-primary/10 text-primary'
				: 'border-border/60 bg-card text-muted-foreground hover:bg-muted hover:text-foreground'}"
			aria-pressed={activeFilter === tab.value}
			onclick={() => onFilter(tab.value)}
		>
			{tab.label}
			<span class="rounded-full bg-background/60 px-1.5 py-0.5 text-[9px] font-bold">
				{tab.count}
			</span>
		</button>
	{/each}
</div>
