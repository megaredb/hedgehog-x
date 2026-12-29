<script lang="ts">
	import { X } from '@lucide/svelte';
	import { Search } from '$lib/shared/ui/search';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import type { BroadcastScope } from './broadcast-list';

	interface Props {
		query: string;
		scope: BroadcastScope;
		hasQuery: boolean;
		onSubmit: (value: string) => void;
		onClear: () => void;
	}

	let { query, scope, hasQuery, onSubmit, onClear }: Props = $props();
	let debounceTimer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => () => clearTimeout(debounceTimer));

	function handleQueryInput(value: string) {
		clearTimeout(debounceTimer);
		debounceTimer = setTimeout(() => onSubmit(value), 250);
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		clearTimeout(debounceTimer);
		const form = event.currentTarget as HTMLFormElement;
		const value = new FormData(form).get('q');
		onSubmit(typeof value === 'string' ? value : '');
	}
</script>

<form
	class="flex w-full min-w-0 flex-1 items-center gap-2 sm:w-[300px] sm:flex-none"
	method="GET"
	role="search"
	onsubmit={handleSubmit}
>
	<Search
		class="min-w-0 flex-1 sm:w-64"
		name="q"
		value={query}
		onValueChange={handleQueryInput}
		placeholder={strings.broadcasts.listSearchPlaceholderShort}
		ariaLabel={strings.broadcasts.listSearchAria}
		maxlength={80}
		clearable={false}
	/>
	{#if hasQuery}
		<Button type="button" variant="ghost" size="sm" onclick={onClear} class="h-9 shrink-0 gap-1.5">
			<X class="h-3.5 w-3.5" />
			{strings.broadcasts.listSearchReset}
		</Button>
	{/if}
	<input type="hidden" name="scope" value={scope} />
</form>
