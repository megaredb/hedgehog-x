<script lang="ts">
	import { adminStrings, strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { ListFilterBar } from '$lib/shared/ui/common';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import AnalyticsDonationTable from './AnalyticsDonationTable.svelte';
	import {
		DONATION_SORT_OPTIONS,
		DONATION_SOURCE_OPTIONS,
		filterDonations,
		type AnalyticsRevenue
	} from './analytics-view';

	let { open = $bindable(false), revenue }: { open?: boolean; revenue: AnalyticsRevenue } =
		$props();

	let donationSearch = $state('');
	let donationSort = $state('new');
	let donationPeriod = $state('all');
	let donationSource = $state('all');

	const filteredDonations = $derived(
		filterDonations(revenue.recent, {
			query: donationSearch,
			period: donationPeriod,
			source: donationSource,
			sort: donationSort
		})
	);
</script>

<BaseModal
	bind:open
	title={adminStrings.analyticsAllDonationsBtn}
	description={adminStrings.analyticsAllDonationsDesc}
	widthClass="sm:max-w-4xl"
>
	<div class="space-y-4">
		<ListFilterBar
			bind:search={donationSearch}
			bind:period={donationPeriod}
			bind:source={donationSource}
			bind:sort={donationSort}
			searchPlaceholder={adminStrings.analyticsSearchDonationsPlaceholder}
			sourceOptions={DONATION_SOURCE_OPTIONS}
			sortOptions={DONATION_SORT_OPTIONS}
			resultCount={filteredDonations.length}
			totalCount={revenue.donationsCount}
		/>
		<AnalyticsDonationTable donations={filteredDonations} variant="full" />
	</div>
	{#snippet footer()}
		<Button variant="outline" onclick={() => (open = false)}>{strings.common.close}</Button>
	{/snippet}
</BaseModal>
