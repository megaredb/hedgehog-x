<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Wallet } from '@lucide/svelte';
	import AnalyticsDonationTable from './AnalyticsDonationTable.svelte';
	import {
		averageDonationRub,
		donationWord,
		formatMoney,
		recentDonationSlice,
		type AnalyticsRevenue
	} from './analytics-view';

	let { revenue, onShowAll }: { revenue: AnalyticsRevenue; onShowAll: () => void } = $props();

	const recentDonations = $derived(recentDonationSlice(revenue.recent));
</script>

<Card class="border-border/50">
	<CardHeader class="flex flex-row items-start justify-between gap-3">
		<div>
			<CardTitle class="flex items-center gap-2 text-base">
				<Wallet class="h-4 w-4 text-success-500" />
				{adminStrings.analyticsManualRevenueTitle}
			</CardTitle>
			<CardDescription>{adminStrings.analyticsManualRevenueDesc}</CardDescription>
		</div>
		<div class="flex items-center gap-2">
			<Badge variant="outline"
				>{revenue.donationsCount} {donationWord(revenue.donationsCount)}</Badge
			>
			<Button variant="outline" size="sm" onclick={onShowAll}
				>{adminStrings.analyticsAllDonationsBtn}</Button
			>
		</div>
	</CardHeader>
	<CardContent class="space-y-4">
		<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
			<div class="rounded-lg border border-border/60 bg-muted/20 p-3">
				<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
					{adminStrings.analyticsTotalLabel}
				</p>
				<p class="mt-1 text-xl font-bold">{formatMoney(revenue.totalRub)} ₽</p>
			</div>
			<div class="rounded-lg border border-border/60 bg-muted/20 p-3">
				<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
					{adminStrings.analytics30DaysLabel}
				</p>
				<p class="mt-1 text-xl font-bold">{formatMoney(revenue.last30Rub)} ₽</p>
				<p class="text-[10px] text-muted-foreground">
					{revenue.last30Count}
					{donationWord(revenue.last30Count)}
				</p>
			</div>
			<div class="rounded-lg border border-border/60 bg-muted/20 p-3">
				<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
					{adminStrings.analyticsDonorsLabel}
				</p>
				<p class="mt-1 text-xl font-bold">{revenue.donors}</p>
			</div>
			<div class="rounded-lg border border-border/60 bg-muted/20 p-3">
				<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
					{adminStrings.analyticsAvgDonationLabel}
				</p>
				<p class="mt-1 text-xl font-bold">
					{formatMoney(averageDonationRub(revenue))} ₽
				</p>
			</div>
		</div>
		<AnalyticsDonationTable donations={recentDonations} variant="recent" />
		<p class="text-[10px] text-muted-foreground">
			{adminStrings.analyticsManualDonationNote}
		</p>
	</CardContent>
</Card>
