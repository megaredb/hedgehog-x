<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { pageTitle, strings } from '$lib/shared/constants';
	import { resolve } from '$app/paths';
	import { CalendarDays, CalendarRange, Settings, Trophy } from '@lucide/svelte';
	import { Tabs, type TabItem } from '$lib/shared/ui/tabs';
	import {
		Empty,
		EmptyDescription,
		EmptyHeader,
		EmptyMedia,
		EmptyTitle
	} from '$lib/shared/ui/empty';
	import type { DonorPeriod } from '$lib/entities/donor';
	import {
		DonorsHero,
		DonorsPodium,
		DonorsRankedList,
		splitDonors
	} from '$lib/features/subscription/ui/parts';
	import type { DonorsPageData } from '$lib/server/donors-page';

	let { data }: { data: DonorsPageData } = $props();

	const podium = $derived(splitDonors(data.leaderboard.donors));
	const premiumDonorIds = $derived(new Set(data.premiumUserIds));
	const periodTabs = $derived<TabItem<DonorPeriod>[]>([
		{
			value: 'all',
			label: 'Всё',
			icon: CalendarRange,
			title: strings.donors.periodAll,
			href: resolve('/donors'),
			active: data.period === 'all'
		},
		{
			value: 'month',
			label: 'Месяц',
			icon: CalendarDays,
			title: strings.donors.periodMonth,
			href: `${resolve('/donors')}?period=month`,
			active: data.period === 'month'
		}
	]);
</script>

<svelte:head>
	<title>{pageTitle(strings.donors.pageTitle)}</title>
	<meta name="description" content={strings.donors.metaDescription} />
</svelte:head>

<div class="layout-content mx-auto max-w-5xl py-6 md:py-10">
	<DonorsHero showAdminPreview={!data.donorsPageEnabled && data.isAdmin} />

	<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
		<Tabs items={periodTabs} ariaLabel="Период донатов" />
		{#if data.myPrivacy}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- fragment appended to the resolved /profile route -->
			<a
				href={`${resolve('/profile')}#donor-privacy`}
				class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
			>
				<Settings class="h-3.5 w-3.5" />
				<span>
					{strings.donors.privacyPrefix}
					{data.myPrivacy.showInDonorsList
						? strings.donors.privacyInList
						: strings.donors.privacyHiddenFromList},
					{data.myPrivacy.showDonationAmount
						? strings.donors.privacyAmountVisible
						: strings.donors.privacyAmountHidden}
				</span>
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{/if}
	</div>

	{#if data.leaderboard.donors.length === 0}
		<Empty>
			<EmptyMedia variant="icon"><Trophy class="h-7 w-7" aria-hidden="true" /></EmptyMedia>
			<EmptyHeader>
				<EmptyTitle>
					{data.period === 'month' ? strings.donors.emptyMonthTitle : strings.donors.emptyAllTitle}
				</EmptyTitle>
				<EmptyDescription>{strings.donors.emptyDescription}</EmptyDescription>
			</EmptyHeader>
		</Empty>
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
