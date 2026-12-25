<script lang="ts">
	import { cn, type WithElementRef } from '$lib/shared/lib/cn';
	import { formControlClass, formControlHeightClass } from '$lib/shared/ui/field-classes';
	import type { HTMLInputAttributes, HTMLInputTypeAttribute } from 'svelte/elements';

	type InputType = Exclude<HTMLInputTypeAttribute, 'file'>;

	type Props = WithElementRef<
		Omit<HTMLInputAttributes, 'type'> &
			({ type: 'file'; files?: FileList } | { type?: InputType; files?: undefined })
	>;

	let {
		ref = $bindable(null),
		value = $bindable(),
		type,
		files = $bindable(),
		class: className,
		'data-slot': dataSlot = 'input',
		...restProps
	}: Props = $props();

	const controlClass = $derived(
		cn(
			formControlClass,
			formControlHeightClass,
			'w-full min-w-0 rounded-full border-0 bg-background px-3.5 py-1.5 text-base shadow-none ring-1 ring-input file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground md:text-sm',
			className
		)
	);
</script>

{#if type === 'file'}
	<input
		bind:this={ref}
		data-slot={dataSlot}
		class={controlClass}
		type="file"
		bind:files
		bind:value
		{...restProps}
	/>
{:else}
	<input
		bind:this={ref}
		data-slot={dataSlot}
		class={controlClass}
		{type}
		bind:value
		{...restProps}
	/>
{/if}
