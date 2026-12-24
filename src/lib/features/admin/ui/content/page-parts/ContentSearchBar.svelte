<script lang="ts">
	import { Search, X } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Input } from '$lib/shared/ui/input';

	let {
		value,
		found,
		onInput,
		onSubmit,
		onClear
	}: {
		value: string;
		found: number | null;
		onInput: (value: string) => void;
		onSubmit: () => void;
		onClear: () => void;
	} = $props();
</script>

<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
	<div class="relative w-full max-w-xl">
		<Search class="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
		<Input
			{value}
			oninput={(event) => onInput(event.currentTarget.value)}
			onkeydown={(event) => {
				if (event.key === 'Enter') {
					event.preventDefault();
					onSubmit();
				}
			}}
			placeholder={adminStrings.contentSearchPlaceholder}
			aria-label={adminStrings.contentSearchAria}
			autocomplete="off"
			class="pr-8 pl-8 text-sm"
		/>
		{#if value}
			<button
				type="button"
				class="absolute top-1.5 right-1.5 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
				onclick={onClear}
				aria-label={adminStrings.contentClearSearchAria}
			>
				<X class="h-4 w-4" />
			</button>
		{/if}
	</div>
	{#if found !== null}
		<Badge variant="secondary" class="self-start font-mono text-[11px]">
			{adminStrings.contentFoundPrefix}{found}
		</Badge>
	{/if}
</div>
