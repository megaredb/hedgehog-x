<script lang="ts">
	import type { Snippet } from 'svelte';

	let { onclick, children }: { onclick: () => void; children: Snippet } = $props();
</script>

<button
	type="button"
	class="flex w-full items-center gap-2 rounded-md p-2 text-left transition hover:bg-muted/50"
	{onclick}
>
	{@render children()}
</button>
