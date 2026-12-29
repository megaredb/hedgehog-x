<script lang="ts">
	import { cn, type WithElementRef, type WithoutChildren } from '$lib/shared/lib/cn';
	import type { HTMLAttributes } from 'svelte/elements';

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: WithoutChildren<WithElementRef<HTMLAttributes<HTMLDivElement>>> = $props();
</script>

<div
	bind:this={ref}
	data-slot="skeleton"
	aria-hidden="true"
	class={cn('animate-pulse rounded-[1.25rem] bg-muted', className)}
	{...restProps}
></div>
