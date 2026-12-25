<script lang="ts">
	import { cn } from '$lib/shared/lib/cn';
	let { count, class: className = '' }: { count: number; class?: string } = $props();
</script>

{#if count > 0}
	<span
		class={cn(
			'inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-foreground px-1.5 py-0.5 font-mono text-[10px] leading-none font-bold text-background tabular-nums',
			className
		)}>{count}</span
	>
{/if}
