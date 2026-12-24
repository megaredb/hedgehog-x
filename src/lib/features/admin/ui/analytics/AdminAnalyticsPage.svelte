<script lang="ts">
	import type { AdminAnalyticsPageData } from '$lib/server/admin-analytics-page';
	import { adminTitle, adminStrings } from '$lib/shared/constants';
	import {
		AnalyticsActivityCard,
		AnalyticsDonationsModal,
		AnalyticsPageHeader,
		AnalyticsRecentSessionsCard,
		AnalyticsRevenueCard,
		AnalyticsSummaryCards,
		AnalyticsTopBooksCard,
		AnalyticsTopChaptersCard,
		AnalyticsUmamiCard
	} from './analytics-parts';

	let { data }: { data: AdminAnalyticsPageData } = $props();
	let donationsOpen = $state(false);
</script>

<svelte:head><title>{adminTitle(adminStrings.analyticsTitle)}</title></svelte:head>

<div class="space-y-8">
	<AnalyticsPageHeader isUmamiConfigured={data.isUmamiConfigured} umamiHost={data.umamiHost} />
	<AnalyticsSummaryCards summary={data.summary} revenue={data.revenue} />
	<AnalyticsRevenueCard revenue={data.revenue} onShowAll={() => (donationsOpen = true)} />
	<AnalyticsActivityCard
		dailyBreakdown={data.dailyBreakdown}
		totalSeconds={data.summary.totalSeconds}
	/>

	<div class="grid gap-6 lg:grid-cols-2">
		<AnalyticsTopBooksCard topBooks={data.topBooks} />
		<AnalyticsTopChaptersCard topChapters={data.topChapters} />
	</div>

	<AnalyticsRecentSessionsCard recentSessions={data.recentSessions} />
	<AnalyticsUmamiCard isUmamiConfigured={data.isUmamiConfigured} umamiHost={data.umamiHost} />
</div>

<AnalyticsDonationsModal bind:open={donationsOpen} revenue={data.revenue} />
