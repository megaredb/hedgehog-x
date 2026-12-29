<script lang="ts">
	import type { AdminHomePageData } from '$lib/server/admin-home-page';
	import { adminTitle, adminStrings } from '$lib/shared/constants';
	import { PageHeader } from '$lib/shared/ui/page-header';
	import OnlineCard from '$lib/features/admin/ui/OnlineCard.svelte';
	import { HomeQuickActions, HomeRecentBooks, HomeStatsGrid } from './home-parts';

	let { data }: { data: AdminHomePageData } = $props();
</script>

<svelte:head><title>{adminTitle(adminStrings.navOverview)}</title></svelte:head>

<div class="space-y-8">
	<PageHeader title={adminStrings.overviewHeading} />

	<OnlineCard initial={data.online} />

	<HomeStatsGrid counts={data.counts} />
	<HomeQuickActions />
	<HomeRecentBooks recentBooks={data.recentBooks} />
</div>
