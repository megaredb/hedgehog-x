<script lang="ts">
	import { cn, type WithElementRef, type WithoutChildren } from '$lib/shared/lib/cn';
	import { formControlClass } from '$lib/shared/ui/field-classes';
	import type { HTMLTextareaAttributes } from 'svelte/elements';

	let {
		ref = $bindable(null),
		value = $bindable(),
		class: className,
		'data-slot': dataSlot = 'textarea',
		...restProps
	}: WithoutChildren<WithElementRef<HTMLTextareaAttributes>> = $props();
</script>

<textarea
	bind:this={ref}
	data-slot={dataSlot}
	class={cn(
		formControlClass,
		'flex field-sizing-content min-h-16 w-full rounded-[1.25rem] border-0 bg-background px-3.5 py-1.5 text-base shadow-none ring-1 ring-input md:text-sm',
		className
	)}
	bind:value
	{...restProps}></textarea>
