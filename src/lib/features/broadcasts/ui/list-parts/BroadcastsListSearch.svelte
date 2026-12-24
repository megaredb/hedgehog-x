<script lang="ts">
	import { Search, X } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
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

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		const form = event.currentTarget as HTMLFormElement;
		const value = new FormData(form).get('q');
		onSubmit(typeof value === 'string' ? value : '');
	}
</script>

<form
	class="flex w-full min-w-0 flex-1 flex-wrap items-center gap-2 sm:w-auto"
	method="GET"
	role="search"
	onsubmit={handleSubmit}
>
	<div class="relative min-w-0 flex-1 sm:w-64">
		<Search class="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
		<Input
			type="search"
			name="q"
			value={query}
			placeholder={strings.broadcasts.listSearchPlaceholderShort}
			aria-label={strings.broadcasts.listSearchAria}
			class="pl-8"
			maxlength={80}
		/>
	</div>
	<Button type="submit" variant="outline" size="sm" class="h-9 shrink-0"
		>{strings.broadcasts.listSearchSubmit}</Button
	>
	{#if hasQuery}
		<Button type="button" variant="ghost" size="sm" onclick={onClear} class="h-9 shrink-0 gap-1.5">
			<X class="h-3.5 w-3.5" />
			{strings.broadcasts.listSearchReset}
		</Button>
	{/if}
	<input type="hidden" name="scope" value={scope} />
</form>
