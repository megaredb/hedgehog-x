<script lang="ts">
	import type { Snippet } from 'svelte';
	import { TriangleAlert } from '@lucide/svelte';

	let { children }: { children: Snippet } = $props();
</script>

<div
	class="flex gap-2 rounded-md border border-warning-500/30 bg-warning-500/10 p-2 text-xs text-warning-800 dark:text-warning-200"
>
	<TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" />{@render children()}
</div>
