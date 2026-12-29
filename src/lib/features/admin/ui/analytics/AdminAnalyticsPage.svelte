<script lang="ts">
	import type { AdminAnalyticsPageData } from '$lib/server/admin-analytics-page';
	import { adminTitle, adminStrings } from '$lib/shared/constants';
	import { ExternalLink, Radio } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { PageHeader } from '$lib/shared/ui/page-header';
	import {
		AnalyticsActivityCard,
		AnalyticsDonationsModal,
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
	<PageHeader title={adminStrings.analyticsTitle}>
		{#if data.isUmamiConfigured}
			<Badge variant="secondary" class="border-success-500/30 bg-success-500/10 text-success-500">
				<Radio class="mr-1.5 h-3.5 w-3.5 animate-pulse" />
				{adminStrings.analyticsUmamiActive}
			</Badge>
			{#if data.umamiHost}
				<a
					href={data.umamiHost}
					target="_blank"
					rel="external noopener noreferrer"
					class="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
				>
					{adminStrings.analyticsUmamiPanel}
					<ExternalLink class="h-3 w-3" />
				</a>
			{/if}
		{:else}
			<Badge variant="outline" class="border-warning-500/30 bg-warning-500/10 text-warning-500">
				{adminStrings.analyticsUmamiNotConfigured}
			</Badge>
		{/if}
	</PageHeader>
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
