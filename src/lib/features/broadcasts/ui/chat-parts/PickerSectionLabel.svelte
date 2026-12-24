<script lang="ts">
	import { Clock } from '@lucide/svelte';

	interface Props {
		label: string;
		recent?: boolean;
	}

	let { label, recent = false }: Props = $props();
</script>

<p class="mb-1 flex items-center gap-1 px-1 text-[10px] font-semibold text-muted-foreground">
	{#if recent}<Clock class="h-3 w-3" />{/if}{label}
</p>
