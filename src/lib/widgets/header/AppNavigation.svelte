<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import {
		Bell,
		BookOpen,
		Bookmark,
		Download,
		Heart,
		History as HistoryIcon,
		Home,
		Info,
		Radio,
		Trophy,
		Users
	} from '@lucide/svelte';
	import { themeState, toggleTheme } from '$lib/features/theme';
	import { useSession } from '$lib/features/client';
	import { syncStatus } from '$lib/features/services';
	import { SIDEBAR_COLLAPSED_COOKIE, writeUiCookie } from '$lib/features/client';
	import { strings } from '$lib/shared/constants';
	import { forceOffline } from '$lib/features/client';
	import { notificationBadge } from '$lib/features/client';
	import {
		DesktopSidebar,
		LogoutConfirmModal,
		MobileHeader,
		NavigationPanel,
		formatScheduledAt,
		isNavHrefActive,
		nextHeaderHidden,
		notificationBadgeText,
		notificationsAriaLabel,
		premiumUntilLabel,
		syncQueueAriaLabel,
		type BroadcastInfo,
		type NavigationPanelModel
	} from './parts';
	import { GlobalSearchDialog } from '$lib/widgets/global-search';
	import { startGuide } from '$lib/features/guide';

	const SIDEBAR_STORAGE_KEY = 'hedgehog:sidebar_collapsed';

	const session = useSession(() => page.data.ssrUser);
	const notificationsBadgeText = $derived(notificationBadgeText(notificationBadge.count));
	// The visible counter is part of the link text, so it must also be part of
	// the accessible name (axe label-content-name-mismatch).
	const notificationsAria = $derived(
		notificationsAriaLabel(notificationBadge.count, strings.nav.notifications)
	);
	const subscriptionActive = $derived(
		Boolean(session.user) && Boolean(page.data.subscriptionActive)
	);
	const subscriptionLifetime = $derived(
		Boolean(session.user) && Boolean(page.data.subscriptionLifetime)
	);

	let activeBroadcast = $state<BroadcastInfo | null>(null);
	let broadcastTimer: ReturnType<typeof setInterval> | null = null;
	let activeBroadcastInFlight = false;

	const liveBroadcast = $derived(activeBroadcast?.kind === 'live' ? activeBroadcast : null);
	const scheduledBroadcast = $derived(
		activeBroadcast?.kind === 'scheduled' ? activeBroadcast : null
	);
	const scheduledAtLabel = $derived(
		scheduledBroadcast
			? formatScheduledAt(
					scheduledBroadcast.scheduledStartAt,
					browser ? undefined : 'Europe/Moscow'
				)
			: ''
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

	let y = $state(0);
	let headerHidden = $state(false);
	let isMobileMenuOpen = $state(false);
	let isOnline = $state(true);
	let isCollapsed = $state(Boolean(page.data.sidebarCollapsed));
	let logoutModalOpen = $state(false);
	let isSigningOut = $state(false);
	let searchOpen = $state(false);

	function openSearch() {
		searchOpen = true;
	}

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
			headerHidden = nextHeaderHidden({
				pathname: page.url.pathname,
				scrollTop: nextY,
				delta,
				hidden: headerHidden
			});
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

	const premiumUntil = $derived(
		premiumUntilLabel({
			active: subscriptionActive,
			lifetime: subscriptionLifetime,
			expiresAt: page.data.subscriptionExpiresAt
		})
	);

	const showDonorsLink = $derived(page.data.donorsPageEnabled !== false);

	const groups = $derived.by(() => {
		const pathname = page.url.pathname;
		const rawGroups = [
			{
				links: [
					{ href: resolve('/'), icon: Home, label: 'Главная' },
					{ href: resolve('/books'), icon: BookOpen, label: strings.nav.catalog },
					{ href: resolve('/broadcasts'), icon: Radio, label: 'Трансляции' },
					{ href: resolve('/bookmarks'), icon: Bookmark, label: strings.nav.bookmarks },
					{ href: resolve('/history'), icon: HistoryIcon, label: strings.nav.history },
					{ href: resolve('/downloads'), icon: Download, label: strings.nav.downloads },
					...(session.user
						? [
								{
									href: resolve('/notifications'),
									icon: Bell,
									label: strings.nav.notifications
								}
							]
						: [])
				]
			},
			{
				links: [
					{ href: resolve('/community'), icon: Users, label: strings.nav.community },
					{ href: resolve('/support'), icon: Heart, label: strings.nav.support },
					...(showDonorsLink
						? [{ href: resolve('/donors'), icon: Trophy, label: strings.nav.topUsers }]
						: []),
					{ href: resolve('/about'), icon: Info, label: strings.nav.about }
				]
			}
		];
		return rawGroups.map((group) => ({
			links: group.links.map((link) => ({
				...link,
				active: isNavHrefActive(pathname, link.href)
			}))
		}));
	});

	const showAdmin = $derived(Boolean(session.user) && page.data.isAdmin === true);
	const settingsActive = $derived(isNavHrefActive(page.url.pathname, resolve('/settings')));
	const adminActive = $derived(isNavHrefActive(page.url.pathname, resolve('/admin')));

	const panel = $derived<NavigationPanelModel>({
		groups,
		user: session.user,
		sessionPending: session.isPending,
		profileHref: resolve('/profile'),
		homeHref: resolve('/'),
		notificationsHref: resolve('/notifications'),
		subscriptionHref: resolve('/subscription'),
		settingsHref: resolve('/settings'),
		syncHref: `${resolve('/settings')}?section=sync`,
		feedbackHref: resolve('/feedback'),
		adminHref: resolve('/admin'),
		notificationsCount: notificationBadge.count,
		notificationsBadgeText,
		notificationsAriaLabel: notificationsAria,
		subscriptionActive,
		subscriptionLifetime,
		premiumUntil,
		theme: themeState.resolved,
		onToggleTheme: toggleTheme,
		isOnline,
		sync: {
			show: syncStatus.showHeaderBadge,
			status: syncStatus.status,
			isSyncing: syncStatus.isSyncing,
			count: syncStatus.headerBadgeCount,
			ariaLabel: syncQueueAriaLabel(syncStatus.headerBadgeCount)
		},
		settingsActive,
		showAdmin,
		adminActive,
		scheduledBroadcast,
		scheduledBroadcastHref: scheduledBroadcast
			? resolve('/broadcasts/[id]', { id: scheduledBroadcast.id })
			: '',
		liveBroadcast,
		liveBroadcastHref: liveBroadcast ? resolve('/broadcasts/[id]', { id: liveBroadcast.id }) : '',
		scheduledAtLabel,
		onLogout: () => (logoutModalOpen = true),
		onSearch: openSearch,
		onStartGuide: () => {
			isMobileMenuOpen = false;
			startGuide();
		},
		guideVisible: Boolean(session.user)
	});
</script>

<svelte:window bind:scrollY={y} />

<DesktopSidebar collapsed={isCollapsed} onToggle={toggleCollapsed}>
	<NavigationPanel {...panel} showBrand compact={isCollapsed} onLinkClick={() => {}} />
</DesktopSidebar>

<MobileHeader
	bind:open={isMobileMenuOpen}
	hidden={headerHidden}
	elevated={y > 10 && page.url.pathname === '/'}
	user={panel.user}
	notificationsCount={panel.notificationsCount}
	notificationsBadgeText={panel.notificationsBadgeText}
	notificationsAriaLabel={panel.notificationsAriaLabel}
	homeHref={panel.homeHref}
	notificationsHref={panel.notificationsHref}
	onSearch={openSearch}
>
	<NavigationPanel
		{...panel}
		showBrand={false}
		compact={false}
		onLinkClick={() => (isMobileMenuOpen = false)}
	/>
</MobileHeader>

<LogoutConfirmModal
	bind:open={logoutModalOpen}
	confirming={isSigningOut}
	onConfirm={confirmSignOut}
	onCancel={() => (logoutModalOpen = false)}
/>

<GlobalSearchDialog bind:open={searchOpen} />
