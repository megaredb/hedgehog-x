<script lang="ts" generics="T extends string">
	import { Check } from '@lucide/svelte';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import { subscribeCompactViewport } from '$lib/shared/lib/device';
	import { cn } from '$lib/shared/lib/cn';
	import { strings } from '$lib/shared/constants';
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

	let compact = $state(false);
	let mobileOpen = $state(false);
	const activeItem = $derived(items.find((item) => item.value === value) ?? items[0]);
	const binaryNext = $derived(
		items.length === 2 ? (items.find((item) => item.value !== activeItem?.value) ?? null) : null
	);
	const binaryAriaLabel = $derived(
		binaryNext
			? `${ariaLabel ?? activeItem?.label ?? ''}: ${strings.books.viewSwitchTo(binaryNext.label)}`
			: ''
	);

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => {
			compact = next;
			if (!next) mobileOpen = false;
		});
	});

	function choose(next: T) {
		value = next;
		onValueChange?.(next);
		mobileOpen = false;
	}
</script>

{#if binaryNext}
	<div data-slot="view-mode-switch" class={cn('inline-flex items-center', className)}>
		<button
			type="button"
			data-view-mode-toggle
			aria-label={binaryAriaLabel}
			title={strings.books.viewSwitchTo(binaryNext.label)}
			class={cn(
				'inline-flex shrink-0 items-center justify-center rounded-full border border-border bg-background text-sm font-medium transition hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
				compact ? 'h-11 w-11' : 'h-8 w-8'
			)}
			onclick={() => choose(binaryNext.value)}
		>
			{#if activeItem?.icon}
				{@const ActiveIcon = activeItem.icon}
				<ActiveIcon class="size-4 shrink-0" aria-hidden="true" />
			{/if}
			<span class="sr-only">{activeItem?.label ?? ''}</span>
		</button>
	</div>
{:else if compact}
	<div data-slot="view-mode-switch" class={cn('inline-flex items-center', className)}>
		<button
			type="button"
			aria-label={ariaLabel ?? activeItem?.label ?? ''}
			aria-haspopup="dialog"
			aria-expanded={mobileOpen}
			class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-background text-sm font-medium transition hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
			onclick={() => (mobileOpen = true)}
		>
			{#if activeItem?.icon}
				{@const ActiveIcon = activeItem.icon}
				<ActiveIcon class="size-4 shrink-0" aria-hidden="true" />
			{/if}
			<span class="sr-only">{activeItem?.label ?? ''}</span>
		</button>
	</div>

	<BottomDrawer
		open={mobileOpen}
		title={ariaLabel ?? items[0]?.label ?? ''}
		onCloseRequest={() => (mobileOpen = false)}
		onResizeClose={() => (mobileOpen = false)}
	>
		<div class="grid gap-1.5" role="group" aria-label={ariaLabel}>
			{#each items as item (item.value)}
				{@const Icon = item.icon}
				{@const active = value === item.value}
				<button
					type="button"
					aria-pressed={active}
					class={cn(
						'flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-medium transition',
						active ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted/60'
					)}
					onclick={() => choose(item.value)}
				>
					{#if Icon}<Icon class="size-4 shrink-0" aria-hidden="true" />{/if}
					<span class="min-w-0 flex-1">{item.label}</span>
					{#if active}<Check class="size-4 shrink-0" aria-hidden="true" />{/if}
				</button>
			{/each}
		</div>
	</BottomDrawer>
{:else}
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
				onclick={() => choose(item.value)}
			>
				{#if Icon}
					<Icon class="size-4 shrink-0" aria-hidden="true" />
				{/if}
				<span class={Icon ? 'sr-only' : undefined}>{item.label}</span>
			</button>
		{/each}
	</div>
{/if}
