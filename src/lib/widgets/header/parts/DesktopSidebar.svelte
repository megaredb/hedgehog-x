<script lang="ts">
	import type { Snippet } from 'svelte';
	import { ChevronLeft, ChevronRight } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';

	let {
		collapsed,
		onToggle,
		children
	}: {
		collapsed: boolean;
		onToggle: () => void;
		children: Snippet;
	} = $props();

	let asideEl = $state<HTMLElement | null>(null);

	$effect(() => {
		const aside = asideEl;
		if (!aside) return;
		const onSidebarWheel = (event: WheelEvent) => {
			if (event.ctrlKey || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
			const nav = aside.querySelector<HTMLElement>('.sidebar-nav-scroll');
			if (!nav || nav.scrollHeight <= nav.clientHeight + 1) {
				event.preventDefault();
				return;
			}
			const target = event.target as Node | null;
			if (!target || !nav.contains(target)) {
				event.preventDefault();
				return;
			}
			if (event.deltaY < 0 && nav.scrollTop <= 0) {
				event.preventDefault();
				return;
			}
			if (event.deltaY > 0 && nav.scrollTop + nav.clientHeight >= nav.scrollHeight - 1) {
				event.preventDefault();
			}
		};
		aside.addEventListener('wheel', onSidebarWheel, { passive: false });
		return () => aside.removeEventListener('wheel', onSidebarWheel);
	});
</script>

<aside
	bind:this={asideEl}
	class="sticky top-0 z-20 hidden h-screen shrink-0 flex-col border-r border-border/40 bg-muted/30 py-5 shadow-[4px_0_24px_rgba(0,0,0,0.04)] backdrop-blur-xl lg:flex dark:shadow-[4px_0_24px_rgba(0,0,0,0.2)]"
	aria-label={strings.nav.sidebarAria}
>
	<div class="flex min-h-0 flex-1 flex-col overflow-hidden">
		{@render children()}
	</div>

	<!-- Collapse/expand control on the sidebar edge -->
	<button
		type="button"
		data-guide="sidebar-toggle"
		class="absolute top-6 -right-3 z-30 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-sm transition hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
		onclick={onToggle}
		title={collapsed ? strings.nav.expandMenu : strings.nav.collapseMenu}
		aria-label={collapsed ? strings.nav.expandMenu : strings.nav.collapseMenu}
		aria-expanded={!collapsed}
	>
		{#if collapsed}
			<ChevronRight class="h-3.5 w-3.5" />
		{:else}
			<ChevronLeft class="h-3.5 w-3.5" />
		{/if}
	</button>
</aside>
