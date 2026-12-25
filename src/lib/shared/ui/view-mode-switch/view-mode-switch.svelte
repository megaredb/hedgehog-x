<script lang="ts" generics="T extends string">
	import { cn } from '$lib/shared/lib/cn';
	import type { ViewModeSwitchItem } from './view-mode-switch.types';

	interface Props {
		items: readonly ViewModeSwitchItem<T>[];
		value?: T;
		onValueChange?: (value: T) => void;
		ariaLabel?: string;
		class?: string;
	}

	let {
		items,
		value = $bindable(),
		onValueChange,
		ariaLabel,
		class: className = ''
	}: Props = $props();
</script>

<div
	data-slot="view-mode-switch"
	role="group"
	aria-label={ariaLabel}
	class={cn('inline-flex items-center gap-1.5', className)}
>
	{#each items as item (item.value)}
		{@const Icon = item.icon}
		{@const active = value === item.value}
		<button
			type="button"
			aria-pressed={active}
			aria-label={item.label}
			title={item.label}
			class={cn(
				'relative inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-1 focus-visible:outline-ring max-sm:h-11 max-sm:w-11',
				active
					? 'bg-primary text-primary-foreground'
					: 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
			)}
			onclick={() => {
				value = item.value;
				onValueChange?.(item.value);
			}}
		>
			{#if Icon}
				<Icon class="size-4 shrink-0" aria-hidden="true" />
			{/if}
			<span class={Icon ? 'sr-only' : undefined}>{item.label}</span>
		</button>
	{/each}
</div>
