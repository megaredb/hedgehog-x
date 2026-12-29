<script lang="ts">
	import { Search } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';

	let {
		onOpen,
		variant = 'sidebar',
		collapsed = false
	}: {
		onOpen: () => void;
		variant?: 'sidebar' | 'mobile';
		collapsed?: boolean;
	} = $props();
</script>

{#if variant === 'mobile'}
	<button
		type="button"
		data-slot="global-search-trigger"
		data-guide="global-search"
		onclick={onOpen}
		aria-label={strings.search.triggerAria}
		aria-keyshortcuts="Meta+K Control+K"
		title={strings.search.triggerAria}
		class="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none max-sm:size-11"
	>
		<Search class="h-5 w-5" aria-hidden="true" />
	</button>
{:else}
	<button
		type="button"
		data-slot="global-search-trigger"
		data-guide="global-search"
		onclick={onOpen}
		aria-label={strings.search.triggerAria}
		aria-keyshortcuts="Meta+K Control+K"
		title={collapsed ? strings.search.triggerAria : undefined}
		class="group flex w-full items-center rounded-lg text-sm font-medium text-muted-foreground transition hover:bg-muted/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none max-sm:min-h-11 {collapsed
			? 'mx-auto h-10 w-10 justify-center'
			: 'gap-3 px-3 py-2'}"
	>
		<Search class="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
		{#if !collapsed}
			<span class="truncate">{strings.search.trigger}</span>
			<kbd
				class="ml-auto rounded border border-border/70 bg-muted/60 px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted-foreground"
				>{strings.search.shortcut}</kbd
			>
		{/if}
	</button>
{/if}
