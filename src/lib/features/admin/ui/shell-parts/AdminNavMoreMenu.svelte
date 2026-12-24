<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { ChevronDown } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import * as DropdownMenu from '$lib/shared/ui/dropdown-menu';
	import { isAdminNavActive, type AdminNavItem } from './admin-nav';

	let { items, pathname }: { items: readonly AdminNavItem[]; pathname: string } = $props();
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger
		class="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-border/60 bg-background px-2 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
		aria-label={`${adminStrings.moreBtn}: ${adminStrings.allSectionsAria}`}
	>
		<span>{adminStrings.moreBtn}</span>
		<ChevronDown class="h-3.5 w-3.5" />
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-48">
		{#each items as item (item.href)}
			{@const isActive = isAdminNavActive(item.href, pathname)}
			{@const Icon = item.icon}
			<DropdownMenu.Item
				class={isActive ? 'bg-muted font-medium text-foreground' : ''}
				onSelect={() => void goto(resolve(item.href))}
			>
				<Icon class="h-4 w-4" />
				<span>{item.label}</span>
			</DropdownMenu.Item>
		{/each}
	</DropdownMenu.Content>
</DropdownMenu.Root>
