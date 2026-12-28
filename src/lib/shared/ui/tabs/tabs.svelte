<script lang="ts" generics="T extends string">
	import { cn } from '$lib/shared/lib/cn';
	import TabCount from './tab-count.svelte';
	import type { TabItem, TabsOrientation } from './tabs';

	interface Props {
		items: readonly TabItem<T>[];
		value?: T | null;
		onValueChange?: (value: T) => void;
		ariaLabel?: string;
		orientation?: TabsOrientation;
		/** Show text labels on narrow screens (when enough width is available). */
		mobileLabels?: boolean;
		class?: string;
	}

	let {
		items,
		value = $bindable(null),
		onValueChange,
		ariaLabel,
		orientation = 'horizontal',
		mobileLabels = false,
		class: className = ''
	}: Props = $props();

	const listClass =
		'flex w-full min-w-0 max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:w-auto';
	const tabClass =
		'relative inline-flex min-w-[max-content] flex-[1_0_0%] items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition select-none outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-1 focus-visible:outline-ring sm:flex-none sm:px-3.5 max-sm:min-h-11';
	const activeClass = 'bg-primary text-primary-foreground';
	const inactiveClass = 'text-muted-foreground hover:bg-muted/50 hover:text-foreground';
	const orientationClass = $derived(
		orientation === 'vertical'
			? 'flex-col items-start justify-start gap-0.5 px-3 py-1.5 text-left text-xs'
			: 'flex-row'
	);

	const hasLinks = $derived(items.some((item) => item.href !== undefined));

	function isActive(item: TabItem<T>): boolean {
		if (item.active !== undefined) return item.active;
		return value !== null && value !== undefined && item.value === value;
	}

	function select(item: TabItem<T>) {
		if (item.href === undefined) value = item.value;
		onValueChange?.(item.value);
	}
</script>

{#snippet tabBody(item: TabItem<T>)}
	{@const Icon = item.icon}
	{#if Icon}
		<Icon
			class={orientation === 'vertical' ? 'size-5 shrink-0' : 'size-4 shrink-0'}
			aria-hidden="true"
		/>
	{/if}
	<span class={Icon ? 'contents sm:flex sm:items-center sm:gap-1.5' : 'flex items-center gap-1.5'}>
		<span class={mobileLabels || !Icon ? undefined : 'sr-only sm:not-sr-only'}>{item.label}</span>
		{#if item.count !== null && item.count !== undefined}
			<TabCount
				count={item.count}
				class={isActive(item) ? 'bg-primary-foreground text-primary' : undefined}
			/>
		{/if}
	</span>
{/snippet}

{#if hasLinks}
	<!-- ESLint rule не распознаёт href из данных: значения собирает вызывающий код из resolve(). -->
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	<nav data-slot="tabs" aria-label={ariaLabel} class={cn(listClass, className)}>
		{#each items as item (item.value)}
			{@const active = isActive(item)}
			<a
				href={item.href}
				title={item.title}
				aria-current={active ? 'page' : undefined}
				class={cn(tabClass, orientationClass, active ? activeClass : inactiveClass)}
				onclick={() => select(item)}
			>
				{@render tabBody(item)}
			</a>
		{/each}
	</nav>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{:else}
	<div data-slot="tabs" role="tablist" aria-label={ariaLabel} class={cn(listClass, className)}>
		{#each items as item (item.value)}
			{@const active = isActive(item)}
			<button
				type="button"
				role="tab"
				aria-selected={active}
				title={item.title}
				class={cn(tabClass, orientationClass, active ? activeClass : inactiveClass)}
				onclick={() => select(item)}
			>
				{@render tabBody(item)}
			</button>
		{/each}
	</div>
{/if}
