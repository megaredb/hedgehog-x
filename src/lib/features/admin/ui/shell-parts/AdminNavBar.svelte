<script lang="ts">
	import { onMount } from 'svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { cn } from '$lib/shared/lib/cn';
	import {
		APP_CHROME_SURFACE_CLASS,
		BREADCRUMB_CHROME_EVENT,
		type BreadcrumbChromeState
	} from '$lib/shared/lib/scroll-visibility';
	import { adminStrings } from '$lib/shared/constants';
	import AdminNavMoreMenu from './AdminNavMoreMenu.svelte';
	import { ADMIN_NAV_ITEMS } from './admin-nav-items';
	import { adminNavOverflow, adminNavScrollTarget, isAdminNavActive } from './admin-nav';

	let { pathname, pendingMomentsCount = 0 }: { pathname: string; pendingMomentsCount?: number } =
		$props();

	let navEl = $state<HTMLElement | null>(null);
	let canScrollLeft = $state(false);
	let canScrollRight = $state(false);
	let chromeHidden = $state(false);
	let chromeTop = $state(0);
	let chromeElevated = $state(false);
	const hasNavOverflow = $derived(canScrollLeft || canScrollRight);

	onMount(() => {
		const applyChrome = (detail?: BreadcrumbChromeState) => {
			if (detail) {
				chromeHidden = detail.hidden;
				chromeTop = detail.top + detail.height;
				chromeElevated = detail.elevated;
				return;
			}
			const trail = document.querySelector<HTMLElement>('[data-slot="breadcrumb-trail"]');
			if (!trail) return;
			chromeHidden = trail.dataset.hidden === 'true';
			chromeElevated = trail.dataset.elevated === 'true';
			chromeTop = (Number.parseFloat(getComputedStyle(trail).top) || 0) + trail.offsetHeight;
		};
		applyChrome();
		const onChrome = (event: Event) => {
			const detail = (event as CustomEvent<BreadcrumbChromeState>).detail;
			if (detail) applyChrome(detail);
		};
		window.addEventListener(BREADCRUMB_CHROME_EVENT, onChrome);
		return () => window.removeEventListener(BREADCRUMB_CHROME_EVENT, onChrome);
	});

	function updateNavOverflow() {
		if (!navEl) {
			canScrollLeft = false;
			canScrollRight = false;
			return;
		}
		const next = adminNavOverflow({
			scrollLeft: navEl.scrollLeft,
			clientWidth: navEl.clientWidth,
			scrollWidth: navEl.scrollWidth
		});
		canScrollLeft = next.canScrollLeft;
		canScrollRight = next.canScrollRight;
	}

	$effect(() => {
		const el = navEl;
		if (!el) return;
		updateNavOverflow();
		const observer =
			typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateNavOverflow) : null;
		observer?.observe(el);
		window.addEventListener('resize', updateNavOverflow);
		return () => {
			observer?.disconnect();
			window.removeEventListener('resize', updateNavOverflow);
		};
	});

	$effect(() => {
		const currentPath = pathname;
		const el = navEl;
		if (!el || !currentPath) return;
		if (el.scrollWidth <= el.clientWidth + 1) {
			updateNavOverflow();
			return;
		}
		const active = el.querySelector<HTMLElement>('[data-active="true"]');
		if (active) {
			const navRect = el.getBoundingClientRect();
			const itemRect = active.getBoundingClientRect();
			const target = adminNavScrollTarget({
				navLeft: navRect.left,
				navWidth: navRect.width,
				itemLeft: itemRect.left,
				itemWidth: itemRect.width,
				scrollLeft: el.scrollLeft,
				clientWidth: el.clientWidth,
				scrollWidth: el.scrollWidth
			});
			if (target !== null) el.scrollTo({ left: target, behavior: 'smooth' });
		}
		updateNavOverflow();
	});
</script>

<div
	data-slot="admin-nav-bar"
	data-chrome-hidden={chromeHidden}
	data-elevated={chromeElevated}
	class={cn(
		'sticky z-30 border-b',
		APP_CHROME_SURFACE_CLASS,
		chromeElevated ? 'border-border/40 shadow-sm' : 'border-transparent'
	)}
	style:top={`${chromeTop}px`}
	style:translate={chromeHidden ? `0 calc(-100% - ${chromeTop}px)` : '0 0'}
>
	<div class="mx-auto flex max-w-7xl items-center gap-1.5 px-4 py-1 sm:px-6 sm:py-1.5">
		<div class="relative min-w-0 flex-1">
			<nav
				bind:this={navEl}
				aria-label={adminStrings.sectionsAria}
				onscroll={updateNavOverflow}
				class="flex items-center gap-1 overflow-x-auto overscroll-x-contain py-0.5"
			>
				{#each ADMIN_NAV_ITEMS as item (item.href)}
					{@const isActive = isAdminNavActive(item.href, pathname)}
					{@const Icon = item.icon}
					<Button
						href={item.href}
						variant="ghost"
						size="sm"
						class="h-8 shrink-0 gap-1.5 rounded-full px-2.5 text-sm font-medium sm:px-3.5 {isActive
							? 'bg-primary text-primary-foreground hover:bg-primary/80'
							: 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'}"
						aria-current={isActive ? 'page' : undefined}
						data-active={isActive ? 'true' : undefined}
					>
						<Icon class="h-4 w-4" />
						<span>{item.label}</span>
						{#if item.href === '/admin/moments' && pendingMomentsCount > 0}
							<Badge variant="destructive" class="h-4 px-1 text-[10px]">
								{pendingMomentsCount}
							</Badge>
						{/if}
					</Button>
				{/each}
			</nav>
			{#if canScrollLeft}
				<div
					aria-hidden="true"
					class="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-background to-transparent"
				></div>
			{/if}
			{#if canScrollRight}
				<div
					aria-hidden="true"
					class="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-background to-transparent"
				></div>
			{/if}
		</div>

		{#if hasNavOverflow}
			<AdminNavMoreMenu items={ADMIN_NAV_ITEMS} {pathname} />
		{/if}
	</div>
</div>
