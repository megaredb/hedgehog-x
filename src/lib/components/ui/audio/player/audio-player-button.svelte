<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { Button, type ButtonSize, type ButtonVariant } from '$lib/components/ui/button';
	import { cn } from '$lib/utils.js';

	interface Props {
		/** Accessible name, also shown as the tooltip label. */
		label: string;
		class?: string;
		size?: ButtonSize;
		variant?: ButtonVariant;
		/** `data-slot` marker used by e2e/a11y checks. */
		dataSlot?: string;
		disabled?: boolean;
		onclick?: (e: MouseEvent) => void;
		children?: Snippet;
		[key: string]: unknown;
	}

	let {
		label,
		class: className = '',
		size = 'icon',
		variant = 'ghost',
		dataSlot,
		disabled = false,
		onclick,
		children,
		...rest
	}: Props = $props();

	// Consumer handlers (e.g. press-and-hold fast-forward) must win over the tooltip trigger handlers.
	const consumerHandlers = $derived(
		Object.fromEntries(
			Object.entries(rest).filter(([key]) => key.startsWith('on') && key !== 'onclick')
		)
	);
</script>

<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props: triggerProps })}
			<Button
				aria-label={label}
				class={cn(className)}
				data-slot={dataSlot}
				{disabled}
				{size}
				{variant}
				{...rest}
				{...triggerProps}
				{...consumerHandlers}
				onclick={(e) => {
					(triggerProps as { onclick?: (e: MouseEvent) => void }).onclick?.(e);
					onclick?.(e);
				}}
			>
				{@render children?.()}
			</Button>
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content sideOffset={4}>{label}</Tooltip.Content>
</Tooltip.Root>
