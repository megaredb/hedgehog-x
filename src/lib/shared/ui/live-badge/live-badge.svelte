<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '$lib/shared/lib/cn';

	let { class: className, ...restProps }: HTMLAttributes<HTMLSpanElement> = $props();
</script>

<span
	data-slot="live-badge"
	class={cn(
		'inline-flex shrink-0 items-center rounded-full bg-red-500/15 px-1.5 py-0.5 text-xs font-bold tracking-wide text-red-500',
		className
	)}
	{...restProps}
>
	LIVE
</span>
