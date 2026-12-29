<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Search } from '$lib/shared/ui/search';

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
	<Search
		class="w-full max-w-xl"
		{value}
		onValueChange={onInput}
		onkeydown={(event) => {
			if (event.key === 'Enter') {
				event.preventDefault();
				onSubmit();
			}
		}}
		placeholder={adminStrings.contentSearchPlaceholder}
		ariaLabel={adminStrings.contentSearchAria}
		clearLabel={adminStrings.contentClearSearchAria}
		{onClear}
	/>
	{#if found !== null}
		<Badge variant="secondary" class="self-start font-mono text-[11px]">
			{adminStrings.contentFoundPrefix}{found}
		</Badge>
	{/if}
</div>
