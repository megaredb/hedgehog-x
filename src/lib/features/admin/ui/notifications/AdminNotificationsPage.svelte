<script lang="ts">
	import { untrack } from 'svelte';
	import { ListFilter, Send, Settings2, Sparkles } from '@lucide/svelte';
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page as currentPage } from '$app/state';
	import { buildPaginationHref } from '$lib/shared/ui/pagination';
	import { Tabs, type TabItem } from '$lib/shared/ui/tabs';
	import { Button } from '$lib/shared/ui/button';
	import { PageHeader } from '$lib/shared/ui/page-header';
	import type { AdminNotificationsPageData } from '$lib/server/admin-notifications-page';
	import {
		NotificationCampaignsSection,
		NotificationExamplesSection,
		NotificationSendForm,
		NotificationStatsCards,
		NotificationTelegramButtonsSection,
		campaignFilterUrl,
		notificationsInitialTab,
		type AdminNotificationsTab,
		type CampaignFilterValues
	} from './notification-parts';

	let { data }: { data: AdminNotificationsPageData } = $props();

	let activeTab = $state<AdminNotificationsTab>(
		untrack(() => notificationsInitialTab(currentPage.url.searchParams))
	);

	const notificationTabs = $derived<TabItem<AdminNotificationsTab>[]>([
		{ value: 'send', label: 'Рассылка', icon: Send },
		{ value: 'examples', label: 'Примеры', icon: Sparkles },
		{ value: 'buttons', label: 'Telegram', icon: Settings2 },
		{
			value: 'campaigns',
			label: 'Рассылки',
			icon: ListFilter,
			count: data.campaigns.total
		}
	]);

	function navigateCampaignFilters(values: CampaignFilterValues, page: number) {
		const url = campaignFilterUrl(currentPage.url, values);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved route with filter and pagination query
		void goto(buildPaginationHref(resolve('/admin/notifications'), url, page), {
			noScroll: true,
			keepFocus: true
		});
	}
</script>

<svelte:head>
	<title>{adminTitle(adminStrings.notificationsTitle)}</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader title="Уведомления пользователям">
		<Button href="/notifications" variant="outline" size="sm">Мои уведомления →</Button>
	</PageHeader>
	<NotificationStatsCards counts={data.counts} />
	<Tabs
		items={notificationTabs}
		value={activeTab}
		onValueChange={(value) => (activeTab = value as AdminNotificationsTab)}
		ariaLabel="Разделы уведомлений"
	/>

	{#if activeTab === 'send'}
		<NotificationSendForm
			audienceCounts={data.audienceCounts}
			users={data.users}
			selectedUserId={data.selectedUserId}
		/>
	{:else if activeTab === 'examples'}
		<NotificationExamplesSection
			examples={data.examples}
			latestChapter={data.latestChapter}
			users={data.users}
			audienceCounts={data.audienceCounts}
		/>
	{:else if activeTab === 'buttons'}
		<NotificationTelegramButtonsSection
			telegramButtons={data.telegramButtons}
			origins={data.telegramButtonOrigins}
		/>
	{:else}
		<NotificationCampaignsSection campaigns={data.campaigns} onApply={navigateCampaignFilters} />
	{/if}
</div>
