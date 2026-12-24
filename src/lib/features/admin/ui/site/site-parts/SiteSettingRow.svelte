<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		label,
		description,
		labelId,
		children
	}: { label: string; description?: string; labelId?: string; children: Snippet } = $props();
</script>

<div
	class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
>
	<div>
		<p class="text-sm font-semibold" id={labelId}>{label}</p>
		{#if description}
			<p class="text-xs text-muted-foreground">{description}</p>
		{/if}
	</div>
	{@render children()}
</div>
