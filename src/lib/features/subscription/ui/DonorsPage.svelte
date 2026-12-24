<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { pageTitle, strings } from '$lib/shared/constants';
	import {
		DonorsEmptyState,
		DonorsHero,
		DonorsPeriodTabs,
		DonorsPodium,
		DonorsRankedList,
		splitDonors
	} from '$lib/features/subscription/ui/parts';
	import type { DonorsPageData } from '$lib/server/donors-page';

	let { data }: { data: DonorsPageData } = $props();

	const podium = $derived(splitDonors(data.leaderboard.donors));
	const premiumDonorIds = $derived(new Set(data.premiumUserIds));
</script>

<svelte:head>
	<title>{pageTitle(strings.donors.pageTitle)}</title>
	<meta name="description" content={strings.donors.metaDescription} />
</svelte:head>

<div class="layout-content mx-auto max-w-5xl py-6 md:py-10">
	<DonorsHero showAdminPreview={!data.donorsPageEnabled && data.isAdmin} />

	<DonorsPeriodTabs period={data.period} myPrivacy={data.myPrivacy} />

	{#if data.leaderboard.donors.length === 0}
		<DonorsEmptyState period={data.period} />
	{:else}
		<DonorsPodium donors={podium.topThree} premiumUserIds={premiumDonorIds} />

		<DonorsRankedList donors={podium.rest} premiumUserIds={premiumDonorIds} />

		{#if data.leaderboardLimit !== null && data.leaderboard.donors.length >= data.leaderboardLimit}
			<p class="mt-4 text-center text-xs text-muted-foreground">
				{strings.donors.limitNotice(data.leaderboardLimit)}
			</p>
		{/if}

		{#if data.leaderboard.hiddenDonorsCount > 0}
			<p class="mt-4 text-center text-xs text-muted-foreground">
				{strings.donors.hiddenCountNotice(data.leaderboard.hiddenDonorsCount)}
			</p>
		{/if}
	{/if}
</div>
