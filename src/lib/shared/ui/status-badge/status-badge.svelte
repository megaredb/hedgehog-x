<script lang="ts" module>
	import { tv, type VariantProps } from 'tailwind-variants';

	export const statusBadgeVariants = tv({
		base: 'inline-flex h-5 w-fit shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
		variants: {
			variant: {
				ok: 'border-success-500/30 bg-success-500/10 text-success-700 dark:text-success-300',
				warning: 'border-warning-500/30 bg-warning-500/10 text-warning-700 dark:text-warning-300',
				error: 'border-destructive/30 bg-destructive/10 text-destructive',
				info: 'border-info-500/30 bg-info-500/10 text-info-700 dark:text-info-300',
				progress: 'border-primary/25 bg-primary/10 text-primary',
				replay: 'border-border bg-muted text-muted-foreground'
			}
		},
		defaultVariants: {
			variant: 'info'
		}
	});

	export type StatusBadgeVariant = NonNullable<VariantProps<typeof statusBadgeVariants>['variant']>;

	const dotTone: Record<StatusBadgeVariant, string> = {
		ok: 'bg-success-500',
		warning: 'bg-warning-500',
		error: 'bg-destructive',
		info: 'bg-info-500',
		progress: 'animate-pulse bg-primary motion-reduce:animate-none',
		replay: 'bg-muted-foreground'
	};
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn, type WithElementRef } from '$lib/shared/lib/cn';

	let {
		ref = $bindable(null),
		class: className,
		variant = 'info',
		label,
		icon,
		dot = true,
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLSpanElement>> & {
		variant?: StatusBadgeVariant;
		/** Visible fallback text; becomes screen-reader-only when children are present. */
		label?: string;
		/** Custom leading icon. Replaces the status dot. */
		icon?: Snippet;
		dot?: boolean;
	} = $props();

	const resolvedVariant = $derived(variant ?? 'info');
</script>

<span
	bind:this={ref}
	data-slot="status-badge"
	data-variant={resolvedVariant}
	class={cn(statusBadgeVariants({ variant: resolvedVariant }), className)}
	{...restProps}
>
	{#if icon}
		<span
			data-slot="status-badge-icon"
			class="inline-flex shrink-0 empty:hidden [&_svg]:size-3"
			aria-hidden="true"
		>
			{@render icon()}
		</span>
	{:else if dot}
		<span
			data-slot="status-badge-dot"
			class={cn('size-1.5 shrink-0 rounded-full', dotTone[resolvedVariant])}
			aria-hidden="true"
		></span>
	{/if}
	{@render children?.()}
	{#if label}
		{#if children}
			<span class="sr-only">{label}</span>
		{:else}
			{label}
		{/if}
	{/if}
</span>
