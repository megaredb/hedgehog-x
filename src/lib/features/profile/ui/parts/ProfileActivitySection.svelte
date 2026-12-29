<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { Tabs, type TabItem } from '$lib/shared/ui/tabs';
	import { CalendarDays, Coins, Flame, Headphones, Trophy } from '@lucide/svelte';
	import { page } from '$app/state';
	import { strings } from '$lib/shared/constants';
	import { formatStreakPeriod, type StreakSummary } from '$lib/entities/listening';
	import { formatRubAmount } from '$lib/entities/donor';
	import { formatDecimalHours, pluralRu } from '$lib/shared/lib/utils';
	import { resolve } from '$app/paths';
	import type { UserLeaderboardStanding } from '$lib/server/subscriptions/reports';
	import {
		leaderboardPlaceText,
		profileStatsTabFromQuery,
		type ProfileStatsTab
	} from './profile-stats-view';

	interface Props {
		streaks: { visits: StreakSummary; listening: StreakSummary };
		standing: UserLeaderboardStanding;
		showInDonorsList: boolean;
		anonymousInDonorsList?: boolean;
	}

	let { streaks, standing, showInDonorsList, anonymousInDonorsList = false }: Props = $props();

	let activeTab = $state<ProfileStatsTab>(
		profileStatsTabFromQuery(page.url.searchParams.get('tab')) ?? 'listening'
	);

	$effect(() => {
		const tab = profileStatsTabFromQuery(page.url.searchParams.get('tab'));
		if (tab) activeTab = tab;
	});

	const statsTabs = $derived<TabItem<ProfileStatsTab>[]>([
		{ value: 'donations', label: strings.profile.statsTabDonations, icon: Coins },
		{ value: 'listening', label: strings.profile.statsTabListening, icon: Headphones },
		{ value: 'streaks', label: strings.profile.statsTabStreaks, icon: Flame }
	]);

	const placeCards = $derived([
		{
			key: 'donations' as const,
			label: strings.profile.statsTabDonations,
			icon: Coins,
			place: standing.donationPlace
		},
		{
			key: 'listening' as const,
			label: strings.profile.statsTabListening,
			icon: Headphones,
			place: standing.listeningPlace
		},
		{
			key: 'streaks' as const,
			label: strings.profile.statsTabStreaks,
			icon: Flame,
			place: standing.streakPlace
		}
	]);

	const streakCards = $derived([
		{
			key: 'visits',
			label: strings.profile.visitsStreakLabel,
			icon: CalendarDays,
			summary: streaks.visits
		},
		{
			key: 'listening',
			label: strings.profile.listeningStreakLabel,
			icon: Headphones,
			summary: streaks.listening
		}
	]);
</script>

<Card id="activity-stats" class="mt-8 gap-0 p-6">
	<div class="flex flex-wrap items-start justify-between gap-2">
		<div class="flex items-center gap-2">
			<Trophy class="size-5 text-warning-500" />
			<h2 class="text-lg font-bold tracking-tight">{strings.profile.statsHeading}</h2>
		</div>
		<a href={resolve('/donors')} class="text-xs font-medium text-primary hover:underline">
			{strings.profile.statsOpenTops}
		</a>
	</div>
	<p class="mt-1 text-sm text-muted-foreground">{strings.profile.statsSubtitle}</p>

	<div class="mt-4 grid gap-2 sm:grid-cols-3">
		{#each placeCards as card (card.key)}
			{@const Icon = card.icon}
			<div
				class="rounded-xl border border-border/50 bg-muted/20 px-3.5 py-3"
				data-guide="profile-place-card"
			>
				<p class="flex items-center gap-1.5 text-xs text-muted-foreground">
					<Icon class="size-3.5" />
					{card.label}
				</p>
				<p class="mt-1 text-sm font-semibold tabular-nums">{leaderboardPlaceText(card.place)}</p>
			</div>
		{/each}
	</div>

	{#if anonymousInDonorsList}
		<p class="mt-3 text-xs text-muted-foreground">
			{strings.profile.statsAnonymousNotice}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- fragment appended to the resolved /profile route -->
			<a
				href={`${resolve('/profile')}#donor-privacy`}
				class="font-medium text-primary hover:underline"
			>
				{strings.profile.statsPrivacyLink}
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</p>
	{:else if !showInDonorsList}
		<p class="mt-3 text-xs text-muted-foreground">
			{strings.profile.statsHiddenNotice}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- fragment appended to the resolved /profile route -->
			<a
				href={`${resolve('/profile')}#donor-privacy`}
				class="font-medium text-primary hover:underline"
			>
				{strings.profile.statsPrivacyLink}
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</p>
	{/if}

	<Tabs
		class="mt-4"
		items={statsTabs}
		bind:value={activeTab}
		ariaLabel={strings.profile.statsTabsAria}
		mobileLabels
	/>

	{#if activeTab === 'donations'}
		<div class="mt-4 grid gap-3 sm:grid-cols-2">
			<div class="rounded-xl border border-border/50 bg-muted/20 p-4">
				<p class="text-sm font-medium text-muted-foreground">
					{strings.profile.statsDonationAmount}
				</p>
				<p class="mt-2 text-3xl font-bold tabular-nums">
					{formatRubAmount(standing.donationTotalRub)}
				</p>
				<p class="mt-1 text-xs text-muted-foreground">
					{strings.profile.statsDonationCount(standing.donationCount)}
				</p>
			</div>
			<div class="rounded-xl border border-border/50 bg-muted/20 p-4">
				<p class="text-sm font-medium text-muted-foreground">
					{strings.profile.statsTabDonations}
				</p>
				<p class="mt-2 text-3xl font-bold tabular-nums">
					{leaderboardPlaceText(standing.donationPlace)}
				</p>
				<p class="mt-1 text-xs text-muted-foreground">
					{strings.profile.statsDonationPlaceHint}
				</p>
			</div>
		</div>
	{:else if activeTab === 'listening'}
		<div class="mt-4 grid gap-3 sm:grid-cols-2">
			<div class="rounded-xl border border-border/50 bg-muted/20 p-4">
				<p class="text-sm font-medium text-muted-foreground">
					{strings.profile.statsListeningHours}
				</p>
				<p class="mt-2 flex items-baseline gap-1.5">
					<span class="text-3xl font-bold tabular-nums">
						{formatDecimalHours(standing.listeningSeconds)}
					</span>
					<span class="text-sm text-muted-foreground">{strings.donors.hoursShort}</span>
				</p>
			</div>
			<div class="rounded-xl border border-border/50 bg-muted/20 p-4">
				<p class="text-sm font-medium text-muted-foreground">
					{strings.profile.listeningStreakLabel}
				</p>
				<p class="mt-2 flex flex-wrap items-baseline gap-1.5">
					<span class="text-3xl font-bold tabular-nums">{streaks.listening.current}</span>
					<span class="text-sm text-muted-foreground">
						{pluralRu(streaks.listening.current, 'день', 'дня', 'дней')}
						{strings.profile.streakCurrentSuffix}
					</span>
				</p>
				<p class="mt-1 text-xs text-muted-foreground">
					{strings.profile.streakMaxLabel}: {streaks.listening.max}
				</p>
			</div>
		</div>
	{:else}
		<div class="mt-4">
			<h3 class="text-sm font-semibold">{strings.profile.streaksHeading}</h3>
			<p class="mt-0.5 text-xs text-muted-foreground">{strings.profile.streaksSubtitle}</p>
		</div>
		<div class="mt-4 grid gap-3 sm:grid-cols-2">
			{#each streakCards as card (card.key)}
				{@const Icon = card.icon}
				<div class="rounded-xl border border-border/50 bg-muted/20 p-4">
					<p class="flex items-center gap-2 text-sm font-medium">
						<Icon class="size-4 text-muted-foreground" />
						{card.label}
					</p>
					<p class="mt-2 flex flex-wrap items-baseline gap-1.5">
						<span class="text-3xl font-bold tabular-nums">{card.summary.current}</span>
						<span class="text-sm text-muted-foreground">
							{pluralRu(card.summary.current, 'день', 'дня', 'дней')}
							{strings.profile.streakCurrentSuffix}
						</span>
					</p>
					<dl class="mt-3 space-y-1 text-xs">
						<div class="flex items-baseline justify-between gap-3">
							<dt class="text-muted-foreground">{strings.profile.streakMaxLabel}</dt>
							<dd class="font-medium tabular-nums">
								{card.summary.max}
								{pluralRu(card.summary.max, 'день', 'дня', 'дней')}
							</dd>
						</div>
						<div class="flex items-baseline justify-between gap-3">
							<dt class="text-muted-foreground">{strings.profile.streakMaxPeriodLabel}</dt>
							<dd class="text-right font-medium tabular-nums">
								{formatStreakPeriod(card.summary.maxPeriodStart, card.summary.maxPeriodEnd)}
							</dd>
						</div>
					</dl>
				</div>
			{/each}
		</div>
		<p class="mt-3 text-xs text-muted-foreground">{strings.profile.statsStreakPlaceHint}</p>
	{/if}
</Card>
