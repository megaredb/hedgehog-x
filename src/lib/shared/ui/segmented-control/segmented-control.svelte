<script lang="ts" generics="T extends string">
	import { cn } from '$lib/shared/lib/cn';
	import type { SegmentedControlItem } from './segmented-control.types';

	interface Props {
		items: readonly SegmentedControlItem<T>[];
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

	function select(item: SegmentedControlItem<T>) {
		if (item.disabled || value === item.value) return;
		value = item.value;
		onValueChange?.(item.value);
	}

	function handleKeydown(event: KeyboardEvent) {
		const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
		if (!keys.includes(event.key)) return;
		event.preventDefault();
		const group = (event.currentTarget as HTMLElement).parentElement;
		const buttons = [
			...(group?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? [])
		].filter((button) => !button.disabled);
		if (buttons.length === 0) return;
		const current = buttons.indexOf(event.currentTarget as HTMLButtonElement);
		let next: number;
		if (event.key === 'Home') next = 0;
		else if (event.key === 'End') next = buttons.length - 1;
		else if (event.key === 'ArrowRight' || event.key === 'ArrowDown')
			next = (current + 1) % buttons.length;
		else next = (current - 1 + buttons.length) % buttons.length;
		buttons[next]?.focus();
		buttons[next]?.click();
	}
</script>

<div
	data-slot="segmented-control"
	role="radiogroup"
	aria-label={ariaLabel}
	class={cn(
		'inline-flex items-center gap-1 rounded-full border border-border/60 bg-card/60 p-1',
		className
	)}
>
	{#each items as item (item.value)}
		{@const active = value === item.value}
		<button
			type="button"
			role="radio"
			aria-checked={active}
			disabled={item.disabled}
			title={item.title || undefined}
			data-slot="segmented-control-item"
			class={cn(
				'relative inline-flex min-h-8 flex-1 items-center justify-center rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-1 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 max-sm:min-h-11',
				active
					? 'bg-primary text-primary-foreground'
					: 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
			)}
			onclick={() => select(item)}
			onkeydown={handleKeydown}
		>
			{item.label}
		</button>
	{/each}
</div>
