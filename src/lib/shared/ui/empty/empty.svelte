<script lang="ts">
	import { cn, type WithElementRef } from '$lib/shared/lib/cn';
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';

	let {
		ref = $bindable(null),
		class: className,
		action,
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> & { action?: Snippet } = $props();
</script>

<div
	bind:this={ref}
	data-slot="empty"
	class={cn(
		'flex w-full min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-[1.25rem] p-10 text-center text-balance',
		className
	)}
	{...restProps}
>
	{@render children?.()}
	{#if action}
		<div data-slot="empty-action" class="flex justify-center">{@render action()}</div>
	{/if}
</div>
