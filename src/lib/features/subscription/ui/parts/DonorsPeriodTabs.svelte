<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { resolve } from '$app/paths';
	import { Settings } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import type { DonorPeriod } from '$lib/entities/donor';

	interface DonorPrivacyView {
		showInDonorsList: boolean;
		showDonationAmount: boolean;
	}

	interface Props {
		period: DonorPeriod;
		myPrivacy: DonorPrivacyView | null;
	}

	let { period, myPrivacy }: Props = $props();

	const monthPeriodHref = `${resolve('/donors')}?period=month`;
	const profilePrivacyHref = `${resolve('/profile')}#donor-privacy`;
	const tabClass = $derived((active: boolean) =>
		active
			? 'bg-background text-foreground shadow-xs'
			: 'text-muted-foreground hover:text-foreground'
	);
</script>

<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
	<div class="inline-flex rounded-xl border border-border/60 bg-muted/30 p-1">
		<a
			href={resolve('/donors')}
			class="rounded-lg px-3.5 py-1.5 text-xs font-semibold transition {tabClass(period === 'all')}"
		>
			{strings.donors.periodAll}
		</a>
		<a
			href={monthPeriodHref}
			class="rounded-lg px-3.5 py-1.5 text-xs font-semibold transition {tabClass(
				period === 'month'
			)}"
		>
			{strings.donors.periodMonth}
		</a>
	</div>

	{#if myPrivacy}
		<a
			href={profilePrivacyHref}
			class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
		>
			<Settings class="h-3.5 w-3.5" />
			<span>
				{strings.donors.privacyPrefix}
				{myPrivacy.showInDonorsList
					? strings.donors.privacyInList
					: strings.donors.privacyHiddenFromList},
				{myPrivacy.showDonationAmount
					? strings.donors.privacyAmountVisible
					: strings.donors.privacyAmountHidden}
			</span>
		</a>
	{/if}
</div>
