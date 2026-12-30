<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { pageTitle, strings } from '$lib/shared/constants';
	import { resolve } from '$app/paths';
	import {
		CalendarDays,
		CalendarRange,
		Coins,
		Flame,
		Headphones,
		Settings,
		Trophy
	} from '@lucide/svelte';
	import { Tabs, type TabItem } from '$lib/shared/ui/tabs';
	import {
		Empty,
		EmptyDescription,
		EmptyHeader,
		EmptyMedia,
		EmptyTitle
	} from '$lib/shared/ui/empty';
	import type { DonorPeriod, LeaderboardKind } from '$lib/entities/donor';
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
	const premiumLifetimeDonorIds = $derived(new Set(data.premiumLifetimeUserIds));

	function leaderboardHref(kind: LeaderboardKind, period: DonorPeriod): string {
		const query: string[] = [];
		if (kind !== 'donations') query.push(`tab=${kind}`);
		if (period === 'month') query.push('period=month');
		return query.length ? `${resolve('/donors')}?${query.join('&')}` : resolve('/donors');
	}

	const kindTabs = $derived<TabItem<LeaderboardKind>[]>([
		{
			value: 'donations',
			label: strings.donors.kindDonations,
			icon: Coins,
			title: strings.donors.kindDonationsTitle,
			href: leaderboardHref('donations', data.period),
			active: data.kind === 'donations'
		},
		{
			value: 'listening',
			label: strings.donors.kindListening,
			icon: Headphones,
			title: strings.donors.kindListeningTitle,
			href: leaderboardHref('listening', data.period),
			active: data.kind === 'listening'
		},
		{
			value: 'streaks',
			label: strings.donors.kindStreaks,
			icon: Flame,
			title: strings.donors.kindStreaksTitle,
			href: leaderboardHref('streaks', data.period),
			active: data.kind === 'streaks'
		}
	]);

	const periodTabs = $derived<TabItem<DonorPeriod>[]>([
		{
			value: 'all',
			label: strings.donors.periodAll,
			icon: CalendarRange,
			title: strings.donors.periodAll,
			href: leaderboardHref(data.kind, 'all'),
			active: data.period === 'all'
		},
		{
			value: 'month',
			label: strings.donors.periodMonth,
			icon: CalendarDays,
			title: strings.donors.periodMonth,
			href: leaderboardHref(data.kind, 'month'),
			active: data.period === 'month'
		}
	]);

	const emptyTitle = $derived(
		data.kind === 'listening'
			? strings.donors.emptyListeningTitle
			: data.kind === 'streaks'
				? strings.donors.emptyStreaksTitle
				: data.period === 'month'
					? strings.donors.emptyMonthTitle
					: strings.donors.emptyAllTitle
	);
	const emptyDescription = $derived(
		data.kind === 'donations'
			? strings.donors.emptyDescription
			: data.kind === 'listening'
				? strings.donors.emptyListeningDescription
				: strings.donors.emptyStreaksDescription
	);
</script>

<svelte:head>
	<title>{pageTitle(strings.donors.pageTitle)}</title>
	<meta name="description" content={strings.donors.metaDescription} />
</svelte:head>

<div class="layout-content mx-auto max-w-5xl py-6 md:py-10">
	<DonorsHero showAdminPreview={!data.donorsPageEnabled && data.isAdmin} />

	<div class="mb-6 flex flex-col gap-3">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<Tabs items={kindTabs} ariaLabel={strings.donors.kindAria} mobileLabels />
			<Tabs items={periodTabs} ariaLabel={strings.donors.periodAria} mobileLabels />
		</div>
		{#if data.myPrivacy}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- fragment appended to the resolved /profile route -->
			<a
				href={`${resolve('/profile')}#donor-privacy`}
				class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
			>
				<Settings class="h-3.5 w-3.5" />
				<span>
					{strings.donors.privacyPrefix}
					{#if data.myPrivacy.anonymousInDonorsList}
						{strings.donors.privacyAnonymous}
					{:else}
						{data.myPrivacy.showInDonorsList
							? strings.donors.privacyInList
							: strings.donors.privacyHiddenFromList},
						{data.myPrivacy.showDonationAmount
							? strings.donors.privacyAmountVisible
							: strings.donors.privacyAmountHidden}
					{/if}
				</span>
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{/if}
	</div>

	{#if data.leaderboard.donors.length === 0}
		<Empty>
			<EmptyMedia variant="icon"><Trophy class="h-7 w-7" aria-hidden="true" /></EmptyMedia>
			<EmptyHeader>
				<EmptyTitle>{emptyTitle}</EmptyTitle>
				<EmptyDescription>{emptyDescription}</EmptyDescription>
			</EmptyHeader>
		</Empty>
	{:else}
		<DonorsPodium
			donors={podium.topThree}
			premiumUserIds={premiumDonorIds}
			premiumLifetimeUserIds={premiumLifetimeDonorIds}
			kind={data.kind}
		/>

		<DonorsRankedList
			donors={podium.rest}
			premiumUserIds={premiumDonorIds}
			premiumLifetimeUserIds={premiumLifetimeDonorIds}
			kind={data.kind}
		/>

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
