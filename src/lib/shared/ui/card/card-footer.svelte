<script lang="ts">
	import { cn, type WithElementRef } from '$lib/shared/lib/cn';
	import type { HTMLAttributes } from 'svelte/elements';

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> = $props();
</script>

<div
	bind:this={ref}
	data-slot="card-footer"
	class={cn(
		'flex items-center rounded-b-[1.25rem] px-(--card-spacing) [.border-t]:pt-(--card-spacing)',
		className
	)}
	{...restProps}
>
	{@render children?.()}
</div>
