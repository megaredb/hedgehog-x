<script lang="ts" module>
	import { tv, type VariantProps } from 'tailwind-variants';

	export const alertVariants = tv({
		base: 'flex w-full items-start gap-3 rounded-[1.25rem] border px-4 py-3 text-sm leading-5 text-foreground',
		variants: {
			variant: {
				info: 'border-info-500/30 bg-info-500/10',
				success: 'border-success-500/30 bg-success-500/10',
				warning: 'border-warning-500/30 bg-warning-500/10',
				error: 'border-destructive/30 bg-destructive/10'
			}
		},
		defaultVariants: {
			variant: 'info'
		}
	});

	export type AlertVariant = NonNullable<VariantProps<typeof alertVariants>['variant']>;
</script>

<script lang="ts">
	import { CircleAlert, CircleCheck, Info, TriangleAlert } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn, type WithElementRef } from '$lib/shared/lib/cn';

	type AlertText = string | Snippet;

	const icons = {
		info: Info,
		success: CircleCheck,
		warning: TriangleAlert,
		error: CircleAlert
	} as const;

	const iconTone: Record<AlertVariant, string> = {
		info: 'text-info-600 dark:text-info-400',
		success: 'text-success-600 dark:text-success-400',
		warning: 'text-warning-600 dark:text-warning-400',
		error: 'text-destructive'
	};

	let {
		ref = $bindable(null),
		class: className,
		variant = 'info',
		icon,
		hideIcon = false,
		title,
		description,
		action,
		role,
		children,
		...restProps
	}: WithElementRef<Omit<HTMLAttributes<HTMLDivElement>, 'title'>> & {
		variant?: AlertVariant;
		/** Custom leading icon. Pass `null` to keep the icon slot empty. */
		icon?: Snippet | null;
		hideIcon?: boolean;
		title?: AlertText;
		description?: AlertText;
		action?: Snippet;
	} = $props();

	const resolvedVariant = $derived(variant ?? 'info');
	const Icon = $derived(icons[resolvedVariant]);
	const showIcon = $derived(!hideIcon && icon !== null);
</script>

<div
	bind:this={ref}
	data-slot="alert"
	data-variant={resolvedVariant}
	role={role ?? (resolvedVariant === 'error' ? 'alert' : 'status')}
	class={cn(alertVariants({ variant: resolvedVariant }), className)}
	{...restProps}
>
	{#if showIcon}
		<span
			data-slot="alert-icon"
			class={cn('mt-0.5 shrink-0 [&>svg]:size-4', iconTone[resolvedVariant])}
		>
			{#if icon}
				{@render icon()}
			{:else}
				<Icon aria-hidden="true" />
			{/if}
		</span>
	{/if}
	<div class="min-w-0 flex-1 space-y-1">
		{#if title}
			<p data-slot="alert-title" class="text-sm leading-5 font-semibold">
				{#if typeof title === 'string'}
					{title}
				{:else}
					{@render title()}
				{/if}
			</p>
		{/if}
		{#if description}
			<p data-slot="alert-description" class="text-sm leading-5 text-muted-foreground">
				{#if typeof description === 'string'}
					{description}
				{:else}
					{@render description()}
				{/if}
			</p>
		{/if}
		{@render children?.()}
	</div>
	{#if action}
		<div data-slot="alert-action" class="shrink-0 self-center">{@render action()}</div>
	{/if}
</div>
