<script lang="ts" generics="T extends string">
	import { cn } from '$lib/shared/lib/utils';
	import {
		tabBarVariantClasses,
		type TabBarItem,
		type TabBarVariant
	} from '$lib/shared/ui/tabs/tab-bar';

	interface Props {
		items: readonly TabBarItem<T>[];
		value: T;
		onSelect: (value: T) => void;
		variant?: TabBarVariant;
		class?: string;
	}

	let { items, value, onSelect, variant = 'desktop', class: className = '' }: Props = $props();

	const styles = $derived(tabBarVariantClasses[variant]);
</script>

<div class={cn(styles.list, className)}>
	{#each items as item (item.value)}
		{@const Icon = item.icon}
		<button
			type="button"
			class={cn(styles.tab, value === item.value ? styles.active : styles.inactive)}
			onclick={() => onSelect(item.value)}
			aria-pressed={value === item.value}
		>
			{#if Icon}
				<Icon class={cn(styles.icon, item.iconClass)} aria-hidden="true" />
			{/if}
			<span>{item.label}</span>
		</button>
	{/each}
</div>

<style>
	.tabs-scroll {
		scrollbar-width: none;
		-ms-overflow-style: none;
	}

	.tabs-scroll::-webkit-scrollbar {
		display: none;
	}
</style>
