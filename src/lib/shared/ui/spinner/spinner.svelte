<script lang="ts" module>
	import { tv, type VariantProps } from 'tailwind-variants';

	export const spinnerVariants = tv({
		base: 'inline-flex items-center justify-center [&>svg]:shrink-0',
		variants: {
			size: {
				xs: '[&>svg]:size-3',
				sm: '[&>svg]:size-3.5',
				md: '[&>svg]:size-4',
				lg: '[&>svg]:size-6'
			}
		},
		defaultVariants: {
			size: 'md'
		}
	});

	export type SpinnerSize = NonNullable<VariantProps<typeof spinnerVariants>['size']>;
</script>

<script lang="ts">
	import { LoaderCircle } from '@lucide/svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn, type WithElementRef, type WithoutChildren } from '$lib/shared/lib/cn';

	let {
		ref = $bindable(null),
		class: className,
		size = 'md',
		label,
		showLabel = false,
		...restProps
	}: WithoutChildren<WithElementRef<HTMLAttributes<HTMLSpanElement>>> & {
		size?: SpinnerSize;
		/** Accessible label. Without it the spinner is decorative (`aria-hidden`). */
		label?: string;
		/** Render the label next to the spinner instead of screen-reader-only. */
		showLabel?: boolean;
	} = $props();

	const resolvedSize = $derived(size ?? 'md');
</script>

<span
	bind:this={ref}
	data-slot="spinner"
	role={label ? 'status' : undefined}
	aria-hidden={label ? undefined : 'true'}
	class={cn('inline-flex items-center gap-1.5', spinnerVariants({ size: resolvedSize }), className)}
	{...restProps}
>
	<LoaderCircle class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
	{#if label}
		<span class={showLabel ? undefined : 'sr-only'}>{label}</span>
	{/if}
</span>
