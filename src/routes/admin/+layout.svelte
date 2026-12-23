<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import AdminToastHost from '$lib/components/admin/AdminToastHost.svelte';
	import { adminToast } from '$lib/components/admin/toast.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import {
		Card,
		CardHeader,
		CardTitle,
		CardDescription,
		CardContent
	} from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import adminStrings from '$lib/constants/strings-admin';
	import {
		ShieldAlert,
		Bell,
		BookOpen,
		Bug,
		Clock,
		Image,
		LayoutDashboard,
		ArrowLeft,
		ChartColumn,
		ChevronDown,
		Radio,
		Globe,
		Users,
		Wallet
	} from '@lucide/svelte';

	let { data, children } = $props();

	let lastForm: unknown;

	$effect(() => {
		const form = page.form;
		if (form === lastForm) return;
		lastForm = form;
		if (!form || typeof form !== 'object') return;
		if (page.url.pathname.startsWith('/admin/content')) return;
		const payload = form as { success?: boolean; error?: string; message?: string };
		if (payload.error) adminToast.error(payload.error);
		else if (payload.success) adminToast.success(payload.message ?? adminStrings.savedToast);
	});

	const navItems = [
		{ href: '/admin', label: adminStrings.navOverview, icon: LayoutDashboard },
		{ href: '/admin/content', label: adminStrings.navContent, icon: BookOpen },
		{ href: '/admin/media', label: 'Медиатека', icon: Image },
		{ href: '/admin/moments', label: 'Моменты', icon: Clock },
		{ href: '/admin/broadcasts', label: adminStrings.navBroadcasts, icon: Radio },
		{ href: '/admin/subscriptions', label: adminStrings.navSubscriptions, icon: Wallet },
		{ href: '/admin/users', label: adminStrings.navUsers, icon: Users },
		{ href: '/admin/notifications', label: 'Уведомления', icon: Bell },
		{ href: '/admin/analytics', label: adminStrings.navAnalytics, icon: ChartColumn },
		{ href: '/admin/errors', label: adminStrings.navErrors, icon: Bug },
		{ href: '/admin/site', label: adminStrings.navSite, icon: Globe }
	] as const;
	const fullAdminOnlyHrefs = new Set([
		'/admin/subscriptions',
		'/admin/users',
		'/admin/notifications'
	]);
	const visibleNavItems = $derived(
		data.isFullAdmin ? navItems : navItems.filter((item) => !fullAdminOnlyHrefs.has(item.href))
	);

	let navEl = $state<HTMLElement | null>(null);
	let canScrollLeft = $state(false);
	let canScrollRight = $state(false);
	const hasNavOverflow = $derived(canScrollLeft || canScrollRight);

	function isNavActive(href: string): boolean {
		return href === '/admin' ? page.url.pathname === '/admin' : page.url.pathname.startsWith(href);
	}

	function updateNavOverflow() {
		if (!navEl) {
			canScrollLeft = false;
			canScrollRight = false;
			return;
		}
		canScrollLeft = navEl.scrollLeft > 2;
		canScrollRight = navEl.scrollLeft + navEl.clientWidth < navEl.scrollWidth - 2;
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
		const currentPath = page.url.pathname;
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
			const delta = itemRect.left - navRect.left - (navRect.width - itemRect.width) / 2;
			const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
			const targetLeft = Math.max(0, Math.min(maxScroll, el.scrollLeft + delta));
			el.scrollTo({ left: targetLeft, behavior: 'smooth' });
		}
		updateNavOverflow();
	});
</script>

<div class="admin-root min-h-screen min-w-0 overflow-x-clip bg-background text-foreground">
	{#if !data.isAdmin}
		<div class="container mx-auto flex min-h-[70vh] max-w-lg items-center justify-center p-4">
			<Card class="w-full border-destructive/30">
				<CardHeader class="text-center">
					<div
						class="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10 text-destructive"
					>
						<ShieldAlert class="h-7 w-7" />
					</div>
					<CardTitle class="text-xl">{adminStrings.accessRestrictedTitle}</CardTitle>
					<CardDescription>{adminStrings.accessRestrictedDesc}</CardDescription>
				</CardHeader>
				<CardContent class="space-y-4">
					<p class="text-center text-xs text-muted-foreground">
						{adminStrings.accessRestrictedHint}
					</p>

					<Button variant="outline" href="/" class="w-full gap-2">
						<ArrowLeft class="h-4 w-4" />
						{adminStrings.returnHomeBtn}
					</Button>
				</CardContent>
			</Card>
		</div>
	{:else}
		<!-- Admin Header -->
		<header class="border-b border-border/40 bg-background/95">
			<div class="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2 sm:px-6">
				<div class="flex min-w-0 items-center gap-2">
					<span class="truncate text-sm font-bold tracking-tight sm:text-base">Hedgehog Admin</span>
					{#if data.r2Configured}
						<Badge
							variant="secondary"
							class="shrink-0 border-primary/20 bg-primary/10 px-2 py-0.5 text-[11px] text-primary"
						>
							<span class="hidden sm:inline">Cloudflare&nbsp;</span>R2
						</Badge>
					{:else}
						<Badge variant="destructive" class="shrink-0 px-2 py-0.5 text-[11px]">
							{adminStrings.r2NotConfigured}
						</Badge>
					{/if}
				</div>

				<Button href="/" variant="outline" size="sm" class="h-7 shrink-0 gap-1.5 px-2.5 text-xs">
					<ArrowLeft class="h-3.5 w-3.5" />
					<span>{adminStrings.toSiteBtn}</span>
				</Button>
			</div>
		</header>

		<!-- Compact Admin Navigation Bar -->
		<div
			class="border-b border-border/40 bg-background/95 backdrop-blur-md lg:sticky lg:top-0 lg:z-30"
		>
			<div class="mx-auto flex max-w-7xl items-center gap-1.5 px-4 py-1.5 sm:px-6">
				<div class="relative min-w-0 flex-1">
					<nav
						bind:this={navEl}
						aria-label={adminStrings.sectionsAria}
						onscroll={updateNavOverflow}
						class="flex items-center gap-1 overflow-x-auto overscroll-x-contain py-0.5"
					>
						{#each visibleNavItems as item (item.href)}
							{@const isActive = isNavActive(item.href)}
							{@const Icon = item.icon}
							<Button
								href={item.href}
								variant={isActive ? 'secondary' : 'ghost'}
								size="sm"
								class="h-8 shrink-0 gap-1.5 px-2.5 text-xs"
								aria-current={isActive ? 'page' : undefined}
								data-active={isActive ? 'true' : undefined}
							>
								<Icon class="h-3.5 w-3.5" />
								<span>{item.label}</span>
								{#if item.href === '/admin/moments' && (data.pendingMomentsCount ?? 0) > 0}
									<Badge variant="destructive" class="h-4 px-1 text-[10px]">
										{data.pendingMomentsCount}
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
					<DropdownMenu.Root>
						<DropdownMenu.Trigger
							class="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-border/60 bg-background px-2 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
							aria-label={adminStrings.allSectionsAria}
						>
							<span>{adminStrings.moreBtn}</span>
							<ChevronDown class="h-3.5 w-3.5" />
						</DropdownMenu.Trigger>
						<DropdownMenu.Content align="end" class="w-48">
							{#each visibleNavItems as item (item.href)}
								{@const isActive = isNavActive(item.href)}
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
				{/if}
			</div>
		</div>

		<!-- Admin Content -->
		<main class="mx-auto max-w-7xl p-4 sm:p-6">
			{@render children()}
		</main>
	{/if}
	<AdminToastHost />
</div>

<style>
	:global(.admin-root [class*='overflow-x-auto']:not(.admin-scrollbar-visible)) {
		scrollbar-width: none;
		-ms-overflow-style: none;
	}

	:global(.admin-root [class*='overflow-x-auto']:not(.admin-scrollbar-visible)::-webkit-scrollbar) {
		display: none;
		height: 0;
		width: 0;
	}
</style>
