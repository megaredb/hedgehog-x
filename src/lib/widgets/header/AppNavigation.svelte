<script lang="ts">
	import { onMount, onDestroy, tick } from 'svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import {
		ArrowUpRight,
		Bell,
		BookOpen,
		Bookmark,
		CalendarClock,
		ChevronDown,
		ChevronLeft,
		ChevronRight,
		Crown,
		Download,
		Ellipsis,
		Heart,
		History as HistoryIcon,
		Home,
		Info,
		LogOut,
		Menu,
		MessageSquare,
		Moon,
		Radio,
		Settings,
		ShieldCheck,
		Sun,
		Trophy,
		Users
	} from '@lucide/svelte';
	import LiveBars from '$lib/features/broadcasts/ui/LiveBars.svelte';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import MarqueeText from '$lib/shared/ui/MarqueeText.svelte';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import * as Avatar from '$lib/shared/ui/avatar';
	import { UserAvatar } from '$lib/shared/ui/common';
	import * as Sheet from '$lib/shared/ui/sheet';
	import { Button } from '$lib/shared/ui/button';
	import { Switch } from '$lib/shared/ui/switch';
	import { themeState, toggleTheme } from '$lib/features/theme';
	import { useSession } from '$lib/features/client';
	import { syncStatus } from '$lib/features/services';
	import { SIDEBAR_COLLAPSED_COOKIE, writeUiCookie } from '$lib/features/client';
	import { strings } from '$lib/shared/constants';
	import { forceOffline } from '$lib/features/client';
	import { notificationBadge } from '$lib/features/client';
	import { formatLocalDateTime } from '$lib/shared/lib/utils';

	const SIDEBAR_STORAGE_KEY = 'hedgehog:sidebar_collapsed';

	const session = useSession(() => page.data.ssrUser);
	const authHref = $derived(
		`${resolve('/auth')}?from=${encodeURIComponent(page.url.pathname + page.url.search)}`
	);
	const notificationBadgeText = $derived(
		notificationBadge.count > 99 ? '99+' : String(notificationBadge.count)
	);
	// The visible counter is part of the link text, so it must also be part of
	// the accessible name (axe label-content-name-mismatch).
	const notificationsAriaLabel = $derived(
		notificationBadge.count > 0
			? `${strings.nav.notifications} ${notificationBadgeText}`
			: strings.nav.notifications
	);
	const syncQueueAriaLabel = $derived(
		syncStatus.headerBadgeCount > 0
			? `Очередь синхронизации ${syncStatus.headerBadgeCount}`
			: 'Очередь синхронизации'
	);
	const subscriptionActive = $derived(
		Boolean(session.user) && Boolean(page.data.subscriptionActive)
	);
	const subscriptionLifetime = $derived(
		Boolean(session.user) && Boolean(page.data.subscriptionLifetime)
	);

	type BroadcastParticipant = {
		id: string;
		name: string;
		image: string | null;
		premium: boolean;
	};
	type BroadcastInfo = {
		id: string;
		title: string;
		coverUrl: string | null;
		listeners: number;
		participants: BroadcastParticipant[];
		kind: string;
		scheduledStartAt: string;
		hostUserId?: string | null;
		hostName?: string | null;
		versionTitle?: string | null;
	};
	let activeBroadcast = $state<BroadcastInfo | null>(null);
	let broadcastTimer: ReturnType<typeof setInterval> | null = null;
	let activeBroadcastInFlight = false;

	const liveBroadcast = $derived(activeBroadcast?.kind === 'live' ? activeBroadcast : null);
	const scheduledBroadcast = $derived(
		activeBroadcast?.kind === 'scheduled' ? activeBroadcast : null
	);

	async function refreshActiveBroadcast() {
		if (!browser || !navigator.onLine || forceOffline.enabled || activeBroadcastInFlight) return;
		activeBroadcastInFlight = true;
		try {
			const res = await fetch('/api/broadcasts/active', { cache: 'no-store' });
			if (!res.ok) return;
			const payload = await res.json();
			const next = payload.broadcast;
			activeBroadcast =
				next?.kind === 'live' || next?.kind === 'scheduled'
					? {
							...next,
							participants: Array.isArray(next.participants) ? next.participants : []
						}
					: null;
		} catch {
			// The menu is usable even if the broadcast endpoint is unavailable.
		} finally {
			activeBroadcastInFlight = false;
		}
	}

	function formatScheduledAt(value: string): string {
		const formatted = formatLocalDateTime(value, {
			style: 'long',
			timeZone: browser ? undefined : 'Europe/Moscow'
		});
		return formatted === '—' ? 'Скоро' : formatted;
	}

	let y = $state(0);
	let headerHidden = $state(false);
	let isMobileMenuOpen = $state(false);
	let isOnline = $state(true);
	let isCollapsed = $state(Boolean(page.data.sidebarCollapsed));
	let otherOpen = $state(false);
	let logoutModalOpen = $state(false);
	let isSigningOut = $state(false);
	let desktopAsideEl = $state<HTMLElement | null>(null);
	let menuTriggerEl = $state<HTMLElement | null>(null);

	function toggleCollapsed() {
		isCollapsed = !isCollapsed;
		document.documentElement.classList.toggle('sidebar-collapsed', isCollapsed);
		const value = isCollapsed ? '1' : '0';
		writeUiCookie(SIDEBAR_COLLAPSED_COOKIE, value);
		try {
			localStorage.setItem(SIDEBAR_STORAGE_KEY, value);
		} catch {
			// Ignore storage errors (private mode, etc.)
		}
		void import('$lib/features/services').then((mod) =>
			mod.enqueuePreferencesUpdate({ sidebarCollapsed: isCollapsed })
		);
	}

	async function confirmSignOut() {
		if (isSigningOut) return;
		isSigningOut = true;
		try {
			await session.signOut();
			logoutModalOpen = false;
			isMobileMenuOpen = false;
			await goto(resolve('/'));
		} finally {
			isSigningOut = false;
		}
	}

	onMount(() => {
		const syncOnline = () => {
			isOnline = navigator.onLine;
			if (navigator.onLine && !forceOffline.enabled) void refreshActiveBroadcast();
		};
		syncOnline();
		window.addEventListener('online', syncOnline);
		window.addEventListener('offline', syncOnline);
		let lastScrollY = window.scrollY;
		const onScroll = (event: Event) => {
			const target = event.target;
			const isPageScroller =
				target === null ||
				target === document ||
				target === document.documentElement ||
				target === document.body ||
				(target instanceof HTMLElement && target.hasAttribute('data-page-scroller'));
			if (!isPageScroller) return;

			const nextY =
				target instanceof HTMLElement
					? target.scrollTop
					: (document.scrollingElement?.scrollTop ?? 0);
			const delta = nextY - lastScrollY;
			lastScrollY = nextY;
			y = nextY;
			// The home page is a full-screen showcase; keep its header visible.
			if (page.url.pathname === '/') {
				headerHidden = false;
				return;
			}
			if (nextY < 96) headerHidden = false;
			else if (delta > 6) headerHidden = true;
			else if (delta < -6) headerHidden = false;
		};
		onScroll(new Event('scroll'));
		// The home showcase scrolls an inner container, so capture scroll events.
		window.addEventListener('scroll', onScroll, { passive: true, capture: true });
		// The initial value comes from the server (cookie); keep the pre-paint class in sync.
		document.documentElement.classList.toggle('sidebar-collapsed', isCollapsed);
		const onSidebarSynced = (event: Event) => {
			const collapsed = (event as CustomEvent<{ collapsed?: boolean }>).detail?.collapsed;
			if (typeof collapsed === 'boolean') isCollapsed = collapsed;
		};
		window.addEventListener('hedgehog:sidebar-synced', onSidebarSynced);
		const refreshNotifications = () => {
			if (!session.user) return;
			void notificationBadge.refresh();
			if (page.url.pathname === '/notifications') void invalidateAll();
		};
		const onServiceWorkerMessage = (event: MessageEvent) => {
			const data = event.data as { type?: unknown; unreadCount?: unknown } | null;
			const type = data?.type;
			if (type === 'HEDGEHOG_PUSH') refreshNotifications();
			if (type === 'HEDGEHOG_NOTIFICATIONS_READ') {
				if (typeof data?.unreadCount === 'number') notificationBadge.setCount(data.unreadCount);
				else refreshNotifications();
			}
		};
		if ('serviceWorker' in navigator) {
			navigator.serviceWorker.addEventListener('message', onServiceWorkerMessage);
		}
		const onVisibilityChange = () => {
			if (document.visibilityState !== 'visible') return;
			void refreshActiveBroadcast();
			refreshNotifications();
		};
		// Notification counters must stay fresh even when the tab/PWA is in the
		// background; only the broadcast presence request is visibility-gated.
		const refreshClock = () => {
			if (document.visibilityState === 'visible') void refreshActiveBroadcast();
			refreshNotifications();
		};
		// iOS standalone can miss visibilitychange after returning from the app switcher.
		const refreshOnFocus = () => {
			if (session.user) void notificationBadge.refresh();
		};
		if (session.user) void notificationBadge.refresh();
		broadcastTimer = setInterval(refreshClock, 30_000);
		document.addEventListener('visibilitychange', onVisibilityChange);
		window.addEventListener('focus', refreshOnFocus);
		window.addEventListener('pageshow', refreshOnFocus);
		return () => {
			if (broadcastTimer) clearInterval(broadcastTimer);
			document.removeEventListener('visibilitychange', onVisibilityChange);
			window.removeEventListener('focus', refreshOnFocus);
			window.removeEventListener('pageshow', refreshOnFocus);
			if ('serviceWorker' in navigator) {
				navigator.serviceWorker.removeEventListener('message', onServiceWorkerMessage);
			}
			window.removeEventListener('hedgehog:sidebar-synced', onSidebarSynced);
			window.removeEventListener('online', syncOnline);
			window.removeEventListener('offline', syncOnline);
			window.removeEventListener('scroll', onScroll, { capture: true });
		};
	});

	onDestroy(() => {
		if (broadcastTimer) clearInterval(broadcastTimer);
	});

	$effect(() => {
		const userId = session.user?.id;
		if (!userId) {
			notificationBadge.clear();
			return;
		}
		void notificationBadge.refresh();
	});

	$effect(() => {
		if (typeof window === 'undefined') return;
		const media = window.matchMedia('(min-width: 1024px)');
		const closeOnDesktop = () => {
			if (media.matches) isMobileMenuOpen = false;
		};
		closeOnDesktop();
		media.addEventListener('change', closeOnDesktop);
		return () => media.removeEventListener('change', closeOnDesktop);
	});

	$effect(() => {
		const aside = desktopAsideEl;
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

	const premiumUntil = $derived.by(() => {
		if (!subscriptionActive) return 'Оформить подписку';
		if (subscriptionLifetime) return 'Бессрочный доступ';
		const raw = page.data.subscriptionExpiresAt;
		if (!raw) return 'Подписка активна';
		const date = new Date(raw);
		if (Number.isNaN(date.getTime())) return 'Подписка активна';
		return (
			'Подписка активна до ' +
			date
				.toLocaleDateString('ru-RU', {
					day: 'numeric',
					month: 'long',
					timeZone: 'Europe/Moscow'
				})
				.replace(/\s*г\.$/, '')
		);
	});

	const isActive = (path: string) => {
		if (path === '/') return page.url.pathname === '/';
		if (path === '/books') {
			return page.url.pathname === '/books' || page.url.pathname.startsWith('/books/');
		}
		if (path === '/broadcasts') {
			return page.url.pathname === '/broadcasts' || page.url.pathname.startsWith('/broadcasts/');
		}
		if (path === '/admin') {
			return page.url.pathname === '/admin' || page.url.pathname.startsWith('/admin/');
		}
		return page.url.pathname === path;
	};

	const showDonorsLink = $derived(page.data.donorsPageEnabled !== false);

	const groups = $derived([
		{
			links: [
				{ href: resolve('/'), icon: Home, label: 'Главная' },
				{ href: resolve('/books'), icon: BookOpen, label: strings.nav.catalog },
				{ href: resolve('/broadcasts'), icon: Radio, label: 'Трансляции' },
				{ href: resolve('/bookmarks'), icon: Bookmark, label: strings.nav.bookmarks },
				{ href: resolve('/history'), icon: HistoryIcon, label: strings.nav.history },
				{ href: resolve('/downloads'), icon: Download, label: strings.nav.downloads },
				{ href: resolve('/notifications'), icon: Bell, label: strings.nav.notifications }
			]
		},
		{
			links: [
				{ href: resolve('/community'), icon: Users, label: strings.nav.community },
				{ href: resolve('/support'), icon: Heart, label: strings.nav.support },
				...(showDonorsLink
					? [{ href: resolve('/donors'), icon: Trophy, label: 'Топ донатеров' }]
					: []),
				{ href: resolve('/about'), icon: Info, label: strings.nav.about }
			]
		}
	]);

	const showAdmin = $derived(Boolean(session.user) && page.data.isAdmin === true);
</script>

<svelte:window bind:scrollY={y} />

{#snippet profileLink(onLinkClick: () => void, compact: boolean)}
	{#if session.isPending}
		<div
			class="flex min-w-0 flex-1 items-center {compact ? 'justify-center p-1' : 'gap-3 p-1.5'}"
			aria-hidden="true"
		>
			<span class="h-9 w-9 shrink-0 animate-pulse rounded-full bg-muted"></span>
			{#if !compact}
				<span class="flex min-w-0 flex-1 flex-col gap-1.5">
					<span class="h-3.5 w-24 max-w-full animate-pulse rounded bg-muted"></span>
					<span class="h-3 w-16 animate-pulse rounded bg-muted"></span>
				</span>
			{/if}
		</div>
		<span class="sr-only">{strings.common.loading}</span>
	{:else}
		<a
			href={session.user ? resolve('/profile') : resolve('/auth')}
			onclick={(event) => {
				onLinkClick();
				if (!session.user) {
					event.preventDefault();
					window.location.assign(authHref);
				}
			}}
			title={session.user
				? session.user.name
				: `${strings.common.guest} — ${strings.common.signIn}`}
			class="flex min-w-0 flex-1 items-center rounded-xl text-left transition-colors select-none hover:bg-muted/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring {compact
				? 'justify-center p-1'
				: 'gap-3 p-1.5'}"
		>
			{#if session.user}
				<UserAvatar
					src={session.user.image}
					name={session.user.name}
					premium={subscriptionActive}
					size={subscriptionActive ? 40 : 36}
					loading="eager"
					fetchpriority="high"
					decorative={!compact}
					title={subscriptionActive ? 'Подписка активна' : undefined}
				/>
				{#if !compact}
					<div class="min-w-0 flex-1">
						<p class="truncate text-sm leading-snug font-semibold text-foreground">
							{session.user.name}
						</p>
					</div>
				{/if}
			{:else}
				<div class="flex items-center {compact ? 'justify-center' : 'gap-3'}">
					<Avatar.Root class="h-9 w-9 border border-border/80 shadow-sm">
						<Avatar.Image src="/logo.webp" alt={strings.common.guest} />
						<Avatar.Fallback class="bg-primary/5 text-xs font-semibold text-primary"
							>Г</Avatar.Fallback
						>
					</Avatar.Root>
					{#if !compact}
						<div class="min-w-0 flex-1">
							<p class="truncate text-sm leading-snug font-semibold text-foreground">
								{strings.common.guest}
							</p>
							<p class="truncate text-xs leading-normal text-muted-foreground">
								{strings.common.signIn}
							</p>
						</div>
					{/if}
				</div>
			{/if}
		</a>
	{/if}
{/snippet}

{#snippet broadcastAvatars(broadcast: BroadcastInfo, live: boolean)}
	{#if broadcast.participants.length > 0}
		<div class="mt-1 flex items-center gap-1.5">
			<div class="flex -space-x-1.5">
				{#each broadcast.participants.slice(0, 3) as participant (participant.id)}
					<UserAvatar
						src={participant.image}
						name={participant.name}
						premium={participant.premium}
						size={18}
						title={participant.name}
						loading="lazy"
					/>
				{/each}
			</div>
			{#if broadcast.listeners > 3}
				<span class="text-[8px] font-semibold {live ? 'text-white' : 'text-muted-foreground'}"
					>+{broadcast.listeners - 3}</span
				>
			{/if}
		</div>
	{/if}
{/snippet}

{#snippet navContent(onLinkClick: () => void, showBrand: boolean, compact: boolean)}
	{#if !showBrand}
		<div class="mb-4 flex shrink-0 items-center gap-1 border-b border-border/40 pr-12 pb-4">
			{@render profileLink(onLinkClick, false)}
		</div>
	{/if}

	{#if showBrand}
		<div
			class="mb-4 flex shrink-0 items-center select-none {compact
				? 'justify-center'
				: 'gap-2 px-1.5'}"
		>
			<a
				href={resolve('/')}
				onclick={onLinkClick}
				class="flex min-w-0 items-center gap-3"
				aria-label={strings.common.appName}
				title={strings.common.appName}
			>
				<div
					class="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-primary/20 bg-primary/10 shadow-sm"
				>
					<img alt="" src="/logo.webp" class="h-7 w-7 rounded-full object-cover" />
				</div>
				{#if !compact}
					<span
						class="truncate bg-linear-to-r from-foreground to-foreground/80 bg-clip-text text-lg font-extrabold tracking-tight text-transparent"
					>
						{strings.common.appName}
					</span>
				{/if}
			</a>
		</div>
	{/if}

	<nav
		class="sidebar-nav-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto {compact
			? 'sidebar-nav-compact pr-0'
			: 'pr-0.5'}"
	>
		<div class="flex shrink-0 flex-col gap-1">
			{#each groups as group, groupIndex (groupIndex)}
				{#if groupIndex > 0}
					<div class="my-2 border-t border-border/40"></div>
				{/if}
				<ul class="space-y-0.5">
					{#each group.links as link (link.href)}
						{@const Icon = link.icon}
						<li>
							<a
								href={resolve(link.href as '/')}
								onclick={onLinkClick}
								title={compact ? link.label : undefined}
								aria-label={link.href === resolve('/notifications')
									? notificationsAriaLabel
									: link.label}
								aria-current={isActive(link.href) ? 'page' : undefined}
								data-slot={link.href === resolve('/notifications')
									? 'notification-nav-link'
									: undefined}
								class="group relative flex items-center rounded-lg text-sm font-medium transition-all duration-200 max-sm:min-h-11 {compact
									? 'mx-auto h-10 w-10 justify-center'
									: 'gap-3 px-3 py-2'}
							{isActive(link.href)
									? 'bg-accent font-semibold text-accent-foreground shadow-sm'
									: 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'}"
							>
								<Icon
									class="h-4.5 w-4.5 shrink-0 transition-transform duration-200 group-hover:scale-105"
								/>
								{#if !compact}
									<span class="truncate">{link.label}</span>
								{/if}
								{#if link.href === resolve('/notifications') && notificationBadge.count > 0}
									<span
										data-slot="notification-badge"
										class={compact
											? 'absolute top-1 right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-0.5 text-[8px] font-bold text-primary-foreground'
											: 'ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground'}
										>{notificationBadgeText}</span
									>
								{/if}
							</a>
						</li>
					{/each}
				</ul>
			{/each}

			<!-- Dedicated Subscription & Settings section -->
			<div class="my-2 border-t border-border/40"></div>

			{#if session.isPending}
				{#if compact}
					<div
						class="mx-auto mb-1 h-10 w-10 shrink-0 animate-pulse rounded-xl bg-muted/70"
						aria-hidden="true"
					></div>
				{:else}
					<div
						class="mb-1.5 h-9 w-full shrink-0 animate-pulse rounded-lg bg-muted/70"
						aria-hidden="true"
					></div>
				{/if}
			{:else if compact}
				<a
					href={resolve('/subscription')}
					onclick={onLinkClick}
					title={`${strings.nav.myPremium} — ${premiumUntil}`}
					aria-label={subscriptionActive
						? strings.nav.myPremiumAria(premiumUntil)
						: strings.nav.getPremium}
					class="mx-auto mb-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm transition hover:brightness-110 {subscriptionLifetime
						? 'bg-warning-400 text-warning-950'
						: 'bg-success-700 text-white'}"
				>
					<Crown class="h-4.5 w-4.5" />
				</a>
			{:else}
				<a
					href={resolve('/subscription')}
					onclick={onLinkClick}
					class="group relative mb-1.5 flex h-9 shrink-0 items-center gap-2.5 overflow-hidden rounded-lg px-3 shadow-[0_6px_18px_rgba(16,185,129,0.18)] transition hover:brightness-110 max-sm:min-h-11 {subscriptionLifetime
						? 'bg-warning-400 text-warning-950 shadow-[0_6px_18px_rgba(245,158,11,0.25)]'
						: 'bg-success-700 text-white'}"
					title={premiumUntil}
					aria-label={subscriptionActive
						? strings.nav.myPremiumAria(premiumUntil)
						: strings.nav.getPremium}
				>
					<div
						class="pointer-events-none absolute inset-0 overflow-hidden rounded-lg"
						aria-hidden="true"
					>
						<svg
							class="absolute top-0 left-2 h-2.5 w-2.5 text-white/30"
							style="transform: rotate(20deg)"
							viewBox="0 0 24 24"
							fill="currentColor"
							><path d="m3 7 4 4 5-7 5 7 4-4-2 12H5L3 7Z" /><path d="M5 19h14v1.5H5z" /></svg
						>
						<svg
							class="absolute top-4 left-14 h-3.5 w-3.5 text-white/30"
							style="transform: rotate(-25deg)"
							viewBox="0 0 24 24"
							fill="currentColor"
							><path d="m3 7 4 4 5-7 5 7 4-4-2 12H5L3 7Z" /><path d="M5 19h14v1.5H5z" /></svg
						>
						<svg
							class="absolute top-1 left-28 h-3 w-3 text-white/40"
							style="transform: rotate(15deg)"
							viewBox="0 0 24 24"
							fill="currentColor"
							><path d="m3 7 4 4 5-7 5 7 4-4-2 12H5L3 7Z" /><path d="M5 19h14v1.5H5z" /></svg
						>
						<svg
							class="absolute bottom-0 left-8 h-3 w-3 text-white/35"
							style="transform: rotate(-18deg)"
							viewBox="0 0 24 24"
							fill="currentColor"
							><path d="m3 7 4 4 5-7 5 7 4-4-2 12H5L3 7Z" /><path d="M5 19h14v1.5H5z" /></svg
						>
						<svg
							class="absolute bottom-2 left-22 h-2.5 w-2.5 text-white/30"
							style="transform: rotate(28deg)"
							viewBox="0 0 24 24"
							fill="currentColor"
							><path d="m3 7 4 4 5-7 5 7 4-4-2 12H5L3 7Z" /><path d="M5 19h14v1.5H5z" /></svg
						>
						<svg
							class="absolute top-0 right-4 h-3 w-3 text-white/40"
							style="transform: rotate(-20deg)"
							viewBox="0 0 24 24"
							fill="currentColor"
							><path d="m3 7 4 4 5-7 5 7 4-4-2 12H5L3 7Z" /><path d="M5 19h14v1.5H5z" /></svg
						>
						<svg
							class="absolute right-12 bottom-1 h-2.5 w-2.5 text-white/35"
							style="transform: rotate(18deg)"
							viewBox="0 0 24 24"
							fill="currentColor"
							><path d="m3 7 4 4 5-7 5 7 4-4-2 12H5L3 7Z" /><path d="M5 19h14v1.5H5z" /></svg
						>
						<svg
							class="absolute top-5 right-22 h-2 w-2 text-white/30"
							style="transform: rotate(-30deg)"
							viewBox="0 0 24 24"
							fill="currentColor"
							><path d="m3 7 4 4 5-7 5 7 4-4-2 12H5L3 7Z" /><path d="M5 19h14v1.5H5z" /></svg
						>
						<svg
							class="absolute bottom-0 left-38 h-2 w-2 text-white/30"
							style="transform: rotate(22deg)"
							viewBox="0 0 24 24"
							fill="currentColor"
							><path d="m3 7 4 4 5-7 5 7 4-4-2 12H5L3 7Z" /><path d="M5 19h14v1.5H5z" /></svg
						>
						<svg
							class="absolute top-2 left-46 h-2.5 w-2.5 text-white/35"
							style="transform: rotate(-15deg)"
							viewBox="0 0 24 24"
							fill="currentColor"
							><path d="m3 7 4 4 5-7 5 7 4-4-2 12H5L3 7Z" /><path d="M5 19h14v1.5H5z" /></svg
						>
					</div>
					<Crown class="relative h-4 w-4 shrink-0" />
					<span class="relative truncate text-sm font-bold tracking-tight"
						>{subscriptionActive ? strings.nav.myPremium : strings.nav.getPremium}</span
					>
					<ArrowUpRight class="relative ml-auto h-3.5 w-3.5 text-white/80" />
				</a>
			{/if}

			{#if compact}
				<button
					type="button"
					onclick={() => (otherOpen = !otherOpen)}
					aria-expanded={otherOpen}
					title={strings.nav.more}
					aria-label={strings.nav.more}
					class="mx-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted/40 hover:text-foreground {otherOpen
						? 'bg-muted/50 text-foreground'
						: ''}"
				>
					<Ellipsis class="h-4.5 w-4.5" />
				</button>
			{:else}
				<button
					type="button"
					class="flex w-full shrink-0 items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-muted/40 hover:text-foreground max-sm:min-h-11"
					aria-expanded={otherOpen}
					onclick={() => (otherOpen = !otherOpen)}
				>
					<span>{strings.nav.more}</span>
					<ChevronDown
						class="h-4 w-4 transition-transform duration-200 {otherOpen ? 'rotate-180' : ''}"
					/>
				</button>
			{/if}

			{#if otherOpen}
				<ul class="space-y-0.5">
					<li>
						<a
							href={resolve('/settings')}
							onclick={onLinkClick}
							title={compact ? strings.nav.settings : undefined}
							aria-label={syncStatus.showHeaderBadge && syncStatus.headerBadgeCount > 0
								? `${strings.nav.settings} ${syncStatus.headerBadgeCount}`
								: strings.nav.settings}
							class="group flex items-center rounded-lg text-sm font-medium transition-all duration-200 max-sm:min-h-11 {compact
								? 'mx-auto h-10 w-10 justify-center'
								: 'gap-3 px-3 py-2'}
						{isActive('/settings')
								? 'bg-accent font-semibold text-accent-foreground shadow-sm'
								: 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'}"
						>
							<Settings
								class="h-4.5 w-4.5 shrink-0 transition-transform duration-200 group-hover:scale-105"
							/>
							{#if !compact}
								<span class="truncate">{strings.nav.settings}</span>
							{/if}
							{#if session.user && syncStatus.showHeaderBadge}
								<span
									class="ml-auto inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold {syncStatus.status ===
									'error'
										? 'bg-destructive/15 text-destructive'
										: 'bg-primary/15 text-primary'}"
									title="Состояние синхронизации"
								>
									{#if syncStatus.isSyncing}
										<span class="h-1.5 w-1.5 animate-ping rounded-full bg-primary"></span>
									{:else if syncStatus.headerBadgeCount > 0}
										<span>{syncStatus.headerBadgeCount}</span>
									{:else}
										<span class="h-1.5 w-1.5 rounded-full bg-destructive"></span>
									{/if}
								</span>
							{/if}
						</a>
					</li>
					<li>
						{#if compact}
							<button
								type="button"
								onclick={toggleTheme}
								title={themeState.resolved === 'dark'
									? strings.nav.lightTheme
									: strings.nav.darkTheme}
								aria-label={themeState.resolved === 'dark'
									? strings.nav.enableLightTheme
									: strings.nav.enableDarkTheme}
								class="mx-auto flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted/40 hover:text-foreground"
							>
								{#if themeState.resolved === 'dark'}
									<Sun class="h-4.5 w-4.5" />
								{:else}
									<Moon class="h-4.5 w-4.5" />
								{/if}
							</button>
						{:else}
							<div
								class="flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground"
							>
								<span class="flex items-center gap-3"
									><Moon class="h-4.5 w-4.5" />{strings.nav.darkTheme}</span
								>
								<Switch
									checked={themeState.resolved === 'dark'}
									onCheckedChange={(checked) => {
										const target = checked ? 'dark' : 'light';
										if (themeState.resolved !== target) toggleTheme();
									}}
									aria-label={strings.nav.darkTheme}
								/>
							</div>
						{/if}
					</li>
					<li>
						{#if isOnline}
							<a
								href={resolve('/feedback')}
								onclick={onLinkClick}
								title={compact ? strings.nav.feedback : undefined}
								aria-label={strings.nav.feedback}
								class="group flex items-center rounded-lg text-sm font-medium text-muted-foreground transition-all duration-200 hover:bg-muted/40 hover:text-foreground max-sm:min-h-11 {compact
									? 'mx-auto h-10 w-10 justify-center'
									: 'gap-3 px-3 py-2'}"
							>
								<MessageSquare
									class="h-4.5 w-4.5 shrink-0 transition-transform duration-200 group-hover:scale-105"
								/>
								{#if !compact}
									<span class="truncate">{strings.nav.feedback}</span>
								{/if}
							</a>
						{:else}
							<span
								title={strings.nav.feedbackOfflineTitle}
								aria-label={strings.nav.feedbackOfflineAria}
								aria-disabled="true"
								class="group flex cursor-not-allowed items-center rounded-lg text-sm font-medium text-muted-foreground/45 {compact
									? 'mx-auto h-10 w-10 justify-center'
									: 'gap-3 px-3 py-2'}"
							>
								<MessageSquare class="h-4.5 w-4.5 shrink-0" />
								{#if !compact}
									<span class="truncate">{strings.nav.feedback}</span>
								{/if}
							</span>
						{/if}
					</li>
				</ul>
			{/if}

			{#if scheduledBroadcast}
				{#if compact}
					<a
						href={resolve('/broadcasts/[id]', { id: scheduledBroadcast.id })}
						onclick={onLinkClick}
						title={strings.nav.scheduledPrefix +
							scheduledBroadcast.title +
							(scheduledBroadcast.hostName ? ' · ' + scheduledBroadcast.hostName : '')}
						aria-label={strings.nav.scheduledAriaPrefix +
							scheduledBroadcast.title +
							(scheduledBroadcast.hostName
								? strings.nav.hostSuffix(scheduledBroadcast.hostName)
								: '')}
						class="mx-auto mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-warning-500/30 bg-warning-500/10 text-warning-600 transition hover:bg-warning-500/20 dark:text-warning-300"
					>
						<CalendarClock class="h-4.5 w-4.5" />
					</a>
				{:else}
					<a
						href={resolve('/broadcasts/[id]', { id: scheduledBroadcast.id })}
						onclick={onLinkClick}
						class="mt-2 mb-1 flex shrink-0 items-center gap-2.5 rounded-xl border border-warning-500/25 bg-warning-500/10 px-3 py-2.5 text-foreground shadow-[0_8px_20px_rgba(245,158,11,0.12)] transition hover:bg-warning-500/15"
					>
						<div class="relative h-9 w-6 shrink-0 overflow-hidden rounded bg-warning-500/15">
							{#if scheduledBroadcast.coverUrl}<BlurhashImage
									src={scheduledBroadcast.coverUrl}
									alt={scheduledBroadcast.title}
									class="h-full w-full"
									imgClass="object-cover"
									loading="eager"
								/>{:else}<div class="flex h-full w-full items-center justify-center">
									<CalendarClock class="h-3.5 w-3.5 text-warning-700 dark:text-warning-300" />
								</div>{/if}
						</div>
						<div class="min-w-0 flex-1">
							<p
								class="flex items-center gap-1 text-[8px] font-bold tracking-[0.08em] text-warning-700 uppercase dark:text-warning-300"
							>
								<CalendarClock class="h-2.5 w-2.5" />
								{strings.nav.scheduledBadge}
							</p>
							<MarqueeText class="mt-0.5 text-[10px] font-bold" text={scheduledBroadcast.title} />
							<p class="truncate text-[8px] text-muted-foreground">
								{formatScheduledAt(scheduledBroadcast.scheduledStartAt)}
							</p>
							<p class="truncate text-[8px] text-muted-foreground">
								{strings.nav.hostedBy(scheduledBroadcast.hostName ?? strings.common.appName)}
							</p>
							{@render broadcastAvatars(scheduledBroadcast, false)}
						</div>
						<ArrowUpRight class="h-3.5 w-3.5 text-muted-foreground" />
					</a>
				{/if}
			{/if}

			{#if liveBroadcast}
				{#if compact}
					<a
						href={resolve('/broadcasts/[id]', { id: liveBroadcast.id })}
						onclick={onLinkClick}
						title={strings.nav.livePrefix +
							liveBroadcast.title +
							(liveBroadcast.hostName ? ' · ' + liveBroadcast.hostName : '')}
						aria-label={strings.nav.liveAriaPrefix +
							liveBroadcast.title +
							(liveBroadcast.hostName ? strings.nav.hostSuffix(liveBroadcast.hostName) : '')}
						class="relative mx-auto mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#b94a48] text-white shadow-sm transition hover:brightness-110"
					>
						<Radio class="h-4.5 w-4.5" />
						<span class="absolute top-1.5 right-1.5 h-1.5 w-1.5 animate-pulse rounded-full bg-white"
						></span>
					</a>
				{:else}
					<a
						href={resolve('/broadcasts/[id]', { id: liveBroadcast.id })}
						onclick={onLinkClick}
						class="mt-2 mb-1 flex shrink-0 items-center gap-2.5 rounded-xl bg-[#b94a48] px-3 py-2.5 text-white shadow-[0_10px_25px_rgba(221,91,93,0.16)] transition hover:brightness-110"
					>
						<div class="relative h-9 w-6 shrink-0 overflow-hidden rounded bg-black/20">
							{#if liveBroadcast.coverUrl}<BlurhashImage
									src={liveBroadcast.coverUrl}
									alt={liveBroadcast.title}
									class="h-full w-full"
									imgClass="object-cover"
									loading="eager"
								/>{:else}<div class="flex h-full w-full items-center justify-center">
									<Radio class="h-3.5 w-3.5" />
								</div>{/if}
							<span
								class="absolute top-0.5 right-0.5 h-1.5 w-1.5 animate-pulse rounded-full bg-white"
							></span>
						</div>
						<div class="min-w-0 flex-1">
							<p
								class="flex items-center gap-1 text-[8px] font-bold tracking-[0.08em] text-white uppercase"
							>
								<span class="h-1 w-1 rounded-full bg-white"></span>
								<span class="truncate">{strings.nav.listeningNow}</span>
								<LiveBars tone="light" size="xs" class="shrink-0" />
							</p>
							<MarqueeText class="mt-0.5 text-[10px] font-bold" text={liveBroadcast.title} />
							<p class="truncate text-[8px] text-white">
								{strings.nav.hostedBy(liveBroadcast.hostName ?? strings.common.appName)}
							</p>
							{@render broadcastAvatars(liveBroadcast, true)}
						</div>
						<ArrowUpRight class="h-3.5 w-3.5 text-white/80" />
					</a>
				{/if}
			{/if}

			{#if showAdmin}
				<div class="mt-2 shrink-0 border-t border-border/40 pt-2">
					<a
						href={resolve('/admin')}
						onclick={onLinkClick}
						title={compact ? strings.nav.adminPanel : undefined}
						aria-label={strings.nav.adminPanel}
						class="flex items-center rounded-lg border border-primary/15 bg-primary/5 text-sm font-medium transition hover:bg-primary/10 hover:text-foreground max-sm:min-h-11 {compact
							? 'mx-auto h-10 w-10 justify-center'
							: 'gap-3 px-3 py-2'} {isActive('/admin')
							? 'border-primary/40 bg-primary/10 font-semibold text-foreground'
							: 'text-muted-foreground'}"
					>
						<ShieldCheck class="h-4.5 w-4.5 shrink-0" />
						{#if !compact}
							<span class="truncate">{strings.nav.adminPanel}</span>
						{/if}
					</a>
				</div>
			{/if}
		</div>
	</nav>

	{#if showBrand}
		<div
			class="mt-3 flex shrink-0 border-t border-border/40 pt-3 {compact
				? 'flex-col items-center gap-1.5'
				: 'items-center gap-1'}"
		>
			{@render profileLink(onLinkClick, compact)}
			{#if session.user}
				<Button
					type="button"
					variant="ghost"
					size="icon"
					class="h-9 w-9 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
					onclick={() => (logoutModalOpen = true)}
					title={strings.nav.endSession}
					aria-label={strings.nav.endSession}
				>
					<LogOut class="h-4 w-4" />
				</Button>
			{/if}
		</div>
	{:else if session.user}
		<div class="mt-4 shrink-0 border-t border-border/40 pt-4">
			<Button
				type="button"
				variant="ghost"
				class="h-11 w-full justify-center gap-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
				onclick={() => (logoutModalOpen = true)}
			>
				<LogOut class="h-4 w-4" />
				{strings.common.signOut}
			</Button>
		</div>
	{/if}
{/snippet}

<aside
	bind:this={desktopAsideEl}
	class="sticky top-0 z-20 hidden h-screen shrink-0 flex-col border-r border-border/40 bg-muted/30 py-5 shadow-[4px_0_24px_rgba(0,0,0,0.04)] backdrop-blur-xl lg:flex dark:shadow-[4px_0_24px_rgba(0,0,0,0.2)]"
	aria-label={strings.nav.sidebarAria}
>
	<div class="flex min-h-0 flex-1 flex-col overflow-hidden">
		{@render navContent(() => {}, true, isCollapsed)}
	</div>

	<!-- Collapse/expand control on the sidebar edge -->
	<button
		type="button"
		class="absolute top-6 -right-3 z-30 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-sm transition hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
		onclick={toggleCollapsed}
		title={isCollapsed ? strings.nav.expandMenu : strings.nav.collapseMenu}
		aria-label={isCollapsed ? strings.nav.expandMenu : strings.nav.collapseMenu}
		aria-expanded={!isCollapsed}
	>
		{#if isCollapsed}
			<ChevronRight class="h-3.5 w-3.5" />
		{:else}
			<ChevronLeft class="h-3.5 w-3.5" />
		{/if}
	</button>
</aside>

<header
	class="sticky top-0 z-40 flex w-full items-center justify-between border-b px-4 py-3 transition-all duration-300 lg:hidden {headerHidden
		? '-translate-y-full'
		: 'translate-y-0'} {y > 10
		? 'border-border/40 bg-background/80 shadow-sm backdrop-blur-md'
		: 'border-transparent'}"
	style="padding-top: calc(env(safe-area-inset-top) + 0.75rem); padding-left: calc(1rem + env(safe-area-inset-left)); padding-right: calc(1rem + env(safe-area-inset-right));"
>
	<a
		href={resolve('/')}
		class="flex items-center gap-2 select-none max-sm:-my-1.5 max-sm:min-h-11 max-sm:py-1.5"
	>
		<div
			class="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-primary/20 bg-primary/10 shadow-sm"
		>
			<img alt="" src="/logo.webp" class="h-6.5 w-6.5 rounded-full object-cover" />
		</div>
		<span
			class="text-md bg-linear-to-r from-foreground to-foreground/80 bg-clip-text font-extrabold tracking-tight text-transparent"
		>
			{strings.common.appName}
		</span>
	</a>

	<div class="flex items-center gap-1.5">
		{#if session.user}
			<a
				href={resolve('/notifications')}
				data-slot="notification-bell"
				aria-label={notificationsAriaLabel}
				class="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground max-sm:size-11"
			>
				<Bell class="h-5 w-5" />
				{#if notificationBadge.count > 0}
					<span
						class="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground"
						>{notificationBadgeText}</span
					>
				{/if}
			</a>
		{/if}
		{#if session.user && syncStatus.showHeaderBadge}
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a
				href={`${resolve('/settings')}?section=sync`}
				aria-label={syncQueueAriaLabel}
				class="inline-flex h-8 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold max-sm:min-h-11 {syncStatus.status ===
				'error'
					? 'border-destructive/30 bg-destructive/10 text-destructive'
					: 'border-primary/30 bg-primary/10 text-primary'}"
			>
				{#if syncStatus.isSyncing}
					<span class="h-1.5 w-1.5 animate-ping rounded-full bg-primary"></span>
				{:else if syncStatus.headerBadgeCount > 0}
					<span>{syncStatus.headerBadgeCount}</span>
				{:else}
					<span class="h-1.5 w-1.5 rounded-full bg-destructive"></span>
				{/if}
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{/if}
		<Sheet.Root bind:open={isMobileMenuOpen}>
			<Sheet.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						bind:ref={menuTriggerEl}
						variant="ghost"
						size="icon"
						class="text-muted-foreground hover:text-foreground"
					>
						<Menu class="h-5 w-5" />
						<span class="sr-only">{strings.nav.openMenuSr}</span>
					</Button>
				{/snippet}
			</Sheet.Trigger>
			<Sheet.Content
				side="right"
				aria-label={strings.nav.menuAria}
				class="flex h-full w-[min(88vw,340px)] flex-col overflow-hidden bg-background/95 p-6 backdrop-blur-md"
				style="padding-top: calc(env(safe-area-inset-top) + 1.5rem); padding-bottom: calc(env(safe-area-inset-bottom) + 1.5rem);"
				onCloseAutoFocus={(event) => {
					event.preventDefault();
					// WebKit does not focus a button on pointer click, so restore to our own
					// trigger instead of relying on the previously focused element.
					void tick().then(() => menuTriggerEl?.focus({ preventScroll: true }));
				}}
			>
				{@render navContent(() => (isMobileMenuOpen = false), false, false)}
			</Sheet.Content>
		</Sheet.Root>
	</div>
</header>

<ConfirmModal
	bind:open={logoutModalOpen}
	title={strings.nav.signOutConfirmTitle}
	description={strings.nav.signOutConfirmDesc}
	confirmLabel={strings.common.signOut}
	cancelLabel={strings.common.cancel}
	confirming={isSigningOut}
	onConfirm={confirmSignOut}
	onCancel={() => (logoutModalOpen = false)}
/>

<style>
	.sidebar-nav-scroll {
		scrollbar-gutter: stable;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		scrollbar-color: transparent transparent;
	}

	.sidebar-nav-scroll:hover {
		scrollbar-color: color-mix(in oklch, var(--color-muted-foreground) 30%, transparent) transparent;
	}

	.sidebar-nav-compact {
		scrollbar-gutter: auto;
		scrollbar-width: none;
	}

	.sidebar-nav-compact::-webkit-scrollbar {
		display: none;
	}

	@supports not (scrollbar-color: auto) {
		.sidebar-nav-scroll::-webkit-scrollbar {
			width: 4px;
		}

		.sidebar-nav-scroll::-webkit-scrollbar-track {
			background: transparent;
		}

		.sidebar-nav-scroll::-webkit-scrollbar-thumb {
			border-radius: 9999px;
			background-color: transparent;
		}

		.sidebar-nav-scroll:hover::-webkit-scrollbar-thumb {
			background-color: color-mix(in oklch, var(--color-muted-foreground) 30%, transparent);
		}
	}
</style>
