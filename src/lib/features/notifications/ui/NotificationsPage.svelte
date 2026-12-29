<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { Bell, CreditCard, Info, Lightbulb, Radio, TriangleAlert } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { pageTitle } from '$lib/shared/constants';
	import { strings } from '$lib/shared/constants';
	import { notificationBadge } from '$lib/features/client';
	import { buildPaginationHref } from '$lib/shared/ui/pagination';
	import { Alert } from '$lib/shared/ui/alert';
	import { Button } from '$lib/shared/ui/button';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import type { UserNotification } from '$lib/shared/types';
	import {
		notificationKindLabel,
		type ImportantNotificationKind,
		type NotificationCategory,
		type NotificationReadRequest
	} from '$lib/entities/notification';
	import type { NotificationsPageData } from '$lib/server/notifications-page';
	import { Tabs, type TabItem } from '$lib/shared/ui/tabs';
	import {
		Empty,
		EmptyContent,
		EmptyDescription,
		EmptyHeader,
		EmptyMedia,
		EmptyTitle
	} from '$lib/shared/ui/empty';
	import { notificationEmptyCopy } from '$lib/features/notifications/model/empty-state';
	import {
		NotificationsList,
		NotificationsToolbar,
		allNotificationIds,
		areAllNotificationsSelected,
		notificationCategoryQuery,
		notificationFilterHref,
		notificationUnreadHref,
		toggleNotificationSelection,
		visibleNotificationSelection
	} from '$lib/features/notifications/ui/notification-parts';

	let { data }: { data: NotificationsPageData } = $props();
	let selectedIds = $state<string[]>([]);
	let marking = $state(false);
	let deleting = $state(false);
	let deleteConfirmOpen = $state(false);
	let actionError = $state('');

	const isReadFilter = $derived(data.notificationsPage.filter === 'read');
	const emptyCopy = $derived(
		notificationEmptyCopy(
			data.notificationsPage.category,
			isReadFilter,
			data.notificationsPage.importantKind
		)
	);

	const categoryTabs = $derived([
		{
			id: 'updates' as const,
			label: strings.notifications.updates,
			count: data.notificationsPage.updatesUnread,
			icon: Bell
		},
		{
			id: 'broadcasts' as const,
			label: strings.notifications.broadcasts,
			count: data.notificationsPage.broadcastsUnread,
			icon: Radio
		},
		{
			id: 'proposals' as const,
			label: 'Предложения',
			title: strings.notifications.proposals,
			count: data.notificationsPage.proposalsUnread,
			icon: Lightbulb
		},
		{
			id: 'important' as const,
			label: strings.notifications.important,
			count: data.notificationsPage.importantUnread,
			icon: TriangleAlert
		}
	]);
	const importantTabs = $derived([
		{
			id: 'payment' as const,
			label: notificationKindLabel('payment'),
			count: data.notificationsPage.paymentUnread,
			icon: CreditCard
		},
		{
			id: 'system' as const,
			label: notificationKindLabel('system'),
			count: data.notificationsPage.systemUnread,
			icon: Info
		}
	]);
	const categoryLinks = $derived<TabItem<NotificationCategory>[]>(
		categoryTabs.map((tab) => ({
			value: tab.id,
			label: tab.label,
			href: resolve('/notifications') + notificationCategoryQuery(tab.id),
			count: tab.count,
			icon: tab.icon,
			active: data.notificationsPage.category === tab.id
		}))
	);
	const importantLinks = $derived<TabItem<ImportantNotificationKind>[]>(
		importantTabs.map((tab) => ({
			value: tab.id,
			label: tab.label,
			href: resolve('/notifications') + notificationCategoryQuery('important', tab.id),
			count: tab.count,
			icon: tab.icon,
			active: data.notificationsPage.importantKind === tab.id
		}))
	);
	const allSelected = $derived(
		areAllNotificationsSelected(selectedIds, data.notificationsPage.items)
	);
	$effect(() => {
		const visible = visibleNotificationSelection(selectedIds, data.notificationsPage.items);
		if (visible.length !== selectedIds.length) {
			selectedIds = visible;
		}
	});

	function changeFilter(filter: 'read' | 'unread') {
		selectedIds = [];
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query string is appended to the current resolved route
		void goto(notificationFilterHref(page.url, filter), { noScroll: true, keepFocus: true });
	}

	function showUnreadInCurrentCategory() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- current resolved route with query params
		void goto(notificationUnreadHref(page.url), { noScroll: true });
	}

	function toggleSelected(id: string, checked: boolean) {
		selectedIds = toggleNotificationSelection(selectedIds, id, checked);
	}

	function toggleAllVisible(checked: boolean) {
		selectedIds = checked ? allNotificationIds(data.notificationsPage.items) : [];
	}

	async function markAsRead(selection: NotificationReadRequest) {
		if (marking) return;
		if ('ids' in selection ? selection.ids.length === 0 : data.notificationsPage.unreadCount === 0)
			return;
		marking = true;
		actionError = '';
		try {
			const res = await fetch('/api/notifications/read', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(selection)
			});
			if (!res.ok) throw new Error('read');
			const payload = (await res.json()) as { unreadCount?: number };
			if (typeof payload.unreadCount === 'number') notificationBadge.setCount(payload.unreadCount);
			selectedIds = [];
			await invalidateAll();
		} catch {
			actionError = 'Не удалось отметить уведомления прочитанными';
		} finally {
			marking = false;
		}
	}

	async function markOneRead(item: UserNotification): Promise<void> {
		if (item.readAt) return;
		selectedIds = selectedIds.filter((id) => id !== item.id);
		try {
			const res = await fetch('/api/notifications/read', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ ids: [item.id] })
			});
			if (!res.ok) return;
			const payload = (await res.json()) as { unreadCount?: number };
			if (typeof payload.unreadCount === 'number') notificationBadge.setCount(payload.unreadCount);
		} catch {
			// Navigation still proceeds; the next visibility/poll refresh will retry the count.
		}
	}

	async function openNotification(event: MouseEvent, item: UserNotification): Promise<void> {
		if (!item.href) {
			event.preventDefault();
			await markOneRead(item);
			await invalidateAll();
			return;
		}
		if (event.defaultPrevented || event.button !== 0) return;
		// Modified clicks open a new tab/window: still send the read request in the
		// background, but never block the native navigation.
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
			void markOneRead(item);
			return;
		}
		// On iOS PWA a navigation can cancel a fire-and-forget fetch. Wait for the
		// read response (and the badge update) before navigating to the target.
		event.preventDefault();
		await markOneRead(item);
		await goto(resolve(item.href as '/'));
	}

	function requestDeleteSelected() {
		if (selectedIds.length === 0) return;
		deleteConfirmOpen = true;
	}

	async function confirmDeleteSelected() {
		if (deleting || selectedIds.length === 0) return;
		deleting = true;
		actionError = '';
		try {
			const res = await fetch('/api/notifications/delete', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ ids: selectedIds })
			});
			if (!res.ok) throw new Error('delete');
			const payload = (await res.json()) as { unreadCount?: number };
			if (typeof payload.unreadCount === 'number') notificationBadge.setCount(payload.unreadCount);
			selectedIds = [];
			deleteConfirmOpen = false;
			await invalidateAll();
		} catch {
			actionError = 'Не удалось удалить уведомления';
		} finally {
			deleting = false;
		}
	}

	function goToNotificationSettings() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query section selects the notifications block
		void goto(resolve('/settings') + '?section=notifications');
	}

	function goToPage(nextPage: number) {
		selectedIds = [];
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved route with pagination query
		void goto(buildPaginationHref(resolve('/notifications'), page.url, nextPage), {
			noScroll: true,
			keepFocus: true
		});
	}
</script>

<svelte:head>
	<title>{pageTitle(strings.notifications.title)}</title>
	<meta name="description" content={strings.notifications.description} />
</svelte:head>

<div class="layout-content mx-auto max-w-5xl py-6 md:py-8">
	<div class="mb-5 flex flex-wrap items-center justify-between gap-3">
		<h1 class="text-2xl font-bold tracking-tight sm:text-3xl">
			{strings.notifications.title}
		</h1>
	</div>

	<Tabs
		items={categoryLinks}
		ariaLabel="Категории уведомлений"
		class="mb-2"
		mobileLabels
		onValueChange={() => (selectedIds = [])}
	/>
	{#if data.notificationsPage.category === 'important'}
		<Tabs
			items={importantLinks}
			ariaLabel="Типы важных уведомлений"
			class="mb-4"
			mobileLabels
			onValueChange={() => (selectedIds = [])}
		/>
	{/if}

	<NotificationsToolbar
		{isReadFilter}
		selectedCount={selectedIds.length}
		unreadCount={data.notificationsPage.unreadCount}
		{marking}
		{deleting}
		onFilterChange={changeFilter}
		onMarkSelected={() => {
			if (selectedIds.length > 0) void markAsRead({ ids: selectedIds });
		}}
		onDeleteSelected={requestDeleteSelected}
		onMarkAllRead={() => void markAsRead({ all: true })}
		onOpenSettings={goToNotificationSettings}
	/>

	{#if actionError}
		<Alert variant="error" class="mb-3">{actionError}</Alert>
	{/if}

	{#if data.notificationsPage.items.length === 0}
		<Empty>
			<EmptyMedia variant="icon"><Bell class="h-8 w-8" aria-hidden="true" /></EmptyMedia>
			<EmptyHeader>
				<EmptyTitle>{emptyCopy.title}</EmptyTitle>
				<EmptyDescription>{emptyCopy.description}</EmptyDescription>
			</EmptyHeader>
			{#if isReadFilter}
				<EmptyContent>
					<Button class="gap-2" onclick={showUnreadInCurrentCategory}>
						<Bell class="h-4 w-4" aria-hidden="true" />
						{strings.notifications.newFilter}
					</Button>
				</EmptyContent>
			{/if}
		</Empty>
	{:else}
		<NotificationsList
			items={data.notificationsPage.items}
			{selectedIds}
			{allSelected}
			total={data.notificationsPage.total}
			page={data.notificationsPage.page}
			pageSize={data.notificationsPage.pageSize}
			onToggleItem={toggleSelected}
			onToggleAll={toggleAllVisible}
			onOpenItem={(event, item) => void openNotification(event, item)}
			onPageChange={goToPage}
		/>
	{/if}
</div>

<ConfirmModal
	open={deleteConfirmOpen}
	title={strings.notifications.deleteConfirmTitle(selectedIds.length)}
	description={strings.notifications.deleteConfirmDescription(selectedIds.length)}
	confirmLabel={strings.notifications.deleteSelected}
	destructive={true}
	confirming={deleting}
	onConfirm={() => void confirmDeleteSelected()}
	onCancel={() => {
		if (!deleting) deleteConfirmOpen = false;
	}}
/>
